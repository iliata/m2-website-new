"""
Моделът за разпознаване на под и стени във визуализатора: EfficientViT-Seg-B1, обучен върху ADE20K.
Лиценз на кода и теглата: Apache-2.0 (github.com/mit-han-lab/efficientvit, huggingface.co/han-cai/efficientvit-seg).
Записано в docs/ASSETS.md.

Какво прави скриптът: зарежда теглата (weights_only=True), изнася ги в ONNX (опсет 17, произволен размер, кратен на 32)
и записва теглата като float16 с Cast към float32 пред всяко. Сметките остават в float32 (работи и на WASM, и на WebGPU),
а файлът е наполовина.

  python scripts/visualizer/export-model.py <папка с efficientvit-master> <efficientvit_seg_b1_ade20k.pt> <изход.onnx> [b1|b2|b3]
"""
import sys
import numpy as np
import torch
import onnx
from onnx import helper, numpy_helper, TensorProto

src, weights, out = sys.argv[1:4]
variant = sys.argv[4] if len(sys.argv) > 4 else "b1"
sys.path.insert(0, src)
# хранилището внася onnxsim само за свой помощен скрипт; тук не трябва
import types
sys.modules.setdefault("onnxsim", types.SimpleNamespace(simplify=None))
# triton (само за Linux с видеокарта) се ползва от друг модел в същото хранилище: модулът му се подменя с празен
sys.modules["efficientvit.models.nn.triton_rms_norm"] = types.SimpleNamespace(TritonRMSNorm2dFunc=None)
# другите модели в хранилището (SAM, автоенкодери) искат още библиотеки; тук не трябват
for _name in ("sam", "dc_ae", "dc_ae_with_temporal"):
    _m = types.ModuleType("efficientvit.models.efficientvit." + _name)
    _m.__all__ = []
    sys.modules[_m.__name__] = _m
from efficientvit.models.efficientvit import seg as seg_models  # noqa: E402
from efficientvit.models.nn.norm import set_norm_eps  # noqa: E402

model = getattr(seg_models, "efficientvit_seg_" + variant)(dataset="ade20k")
set_norm_eps(model, 1e-5)
state = torch.load(weights, map_location="cpu", weights_only=True)
model.load_state_dict(state.get("state_dict", state))
model.eval()

x = torch.randn(1, 3, 384, 512)
tmp = out + ".fp32.onnx"
torch.onnx.export(
    model, x, tmp, input_names=["image"], output_names=["logits"], opset_version=17, dynamo=False,
    dynamic_axes={"image": {2: "h", 3: "w"}, "logits": {2: "h8", 3: "w8"}}, do_constant_folding=True,
)

m = onnx.load(tmp)
g = m.graph
casts = []
for init in list(g.initializer):
    if init.data_type != TensorProto.FLOAT:
        continue
    arr = numpy_helper.to_array(init)
    if arr.size < 64:
        continue
    half = numpy_helper.from_array(arr.astype(np.float16), init.name + "_f16")
    g.initializer.remove(init)
    g.initializer.append(half)
    casts.append(helper.make_node("Cast", [half.name], [init.name], to=TensorProto.FLOAT, name=init.name + "_cast"))
for c in reversed(casts):
    g.node.insert(0, c)
onnx.checker.check_model(m)
onnx.save(m, out)
print("saved", out)
