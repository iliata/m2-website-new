# Писмо до издателя на модела за разпознаване (за изпращане от собственика)

**До кого:** авторите на EfficientViT (MIT HAN Lab), издател на теглата `han-cai/efficientvit-seg` в Hugging Face.
Адрес не е измислен тук. Официалните места за връзка са:
- хранилището на кода: https://github.com/mit-han-lab/efficientvit (раздел Issues или контактът в README);
- страницата с теглата: https://huggingface.co/han-cai/efficientvit-seg (раздел Community).

Ако на официалните страници има имейл адрес, писмото се праща там. Ако няма, се публикува като въпрос в Issues или
Community на английски по-долу. Попълнете името и длъжността в подписа. Не добавяйте други лични данни.

**Защо:** кодът и файловете с тегла са обозначени с Apache-2.0. Снимките в ADE20K, върху които е обучен моделът, обаче
са позволени само за нетърговски изследвания и обучение (https://ade20k.csail.mit.edu/terms/). Не е ясно дали това важи
и за теглата (`docs/plans/visualizer-eval.md`, „Лицензи и произход“). До писмен отговор лицензът е блокер за пускането
(`docs/LAUNCH.md`, точка 3).

---

**Subject:** Commercial use of the EfficientViT-Seg B1 (ADE20K) weights in a browser-based room visualizer

Dear EfficientViT authors,

Thank you for publishing EfficientViT and the EfficientViT-Seg checkpoints.

We are M2 Floorings, a flooring and interior finishes retailer in Sofia, Bulgaria. On our company website we are
preparing a room visualizer. A visitor uploads a photo of their own room, and the page shows our floors and wall
coverings in it. To find the floor and the walls, we use your `efficientvit_seg_b1_ade20k.pt` checkpoint from
https://huggingface.co/han-cai/efficientvit-seg. We converted it, unchanged, to ONNX (FP16 storage). It runs entirely
in the visitor's web browser through ONNX Runtime Web. The model file is downloaded from our own website, and the
visitor's photo never leaves their device. We do not redistribute the ADE20K dataset or any of its images.

The code and the checkpoint files are marked Apache-2.0. The ADE20K terms of use, however, allow the images to be used
only for non-commercial research and educational purposes. We would like to respect both, so we would be grateful if
you could tell us:

1. Do you permit commercial use of the EfficientViT-Seg B1 ADE20K weights, including our ONNX conversion, on a public
   commercial website where the model runs in the visitor's browser?
2. If so, are there any conditions we should follow, for example a specific attribution or license notice?
3. If not, or if you are not able to grant this, could you point us to the right party to ask?

We will include the Apache-2.0 license text and an attribution to EfficientViT and MIT HAN Lab on our site.

Thank you very much for your time and for your work.

Kind regards,
[Name, position]
M2 Floorings
bul. Simeonovsko shose 120, Sofia, Bulgaria
https://m2-bg.com
