"""Build the draft JSON files from this worktree's catalogue (standard library only)."""
import collections
import html
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"

def read(name):
    return json.loads((DATA / (name + ".json")).read_text(encoding="utf-8-sig"))

def write(name, data):
    (HERE / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def plain(value):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", value or "")).split())

categories = {item["id"]: item for item in read("categories")}
series = read("catalog")["series"]
by_cat = collections.defaultdict(list)
for item in series:
    by_cat[item["categoryId"]].append(item)

def root(code):
    while code in categories and categories[code]["parentId"]:
        code = categories[code]["parentId"]
    return code

fixed = {
    38:"Ламинат", 47:"Паркет", 44:"Трислоен паркет", 46:"Двуслоен паркет", 73:"Многослоен паркет",
    401:"Хибриден паркет", 49:"Винилова настилка", 267:"Подова настилка от PVC", 436:"Линолеум",
    51:"Мокет", 286:"Мокет на ролка", 269:"Мокет на плочи", 328:"Мокет с печат",
    282:"Спортна настилка", 281:"Каучукова спортна настилка", 283:"Винилова спортна настилка",
    329:"Изкуствена трева", 65:"Терасова дъска", 66:"Терасова дъска", 333:"Подложка за настилка",
    334:"Подов перваз", 402:"Подова лайсна", 271:"Инструмент или принадлежност за монтаж",
    62:"Стенна облицовка", 63:"Стенен панел", 439:"Релефен дървен панел", 300:"Стенна облицовка на ролка",
    106:"Облицовъчна плочка", 70:"Интериорна врата", 285:"Каса за врата", 352:"Дръжка за врата",
}
bath = {
    280:"Изделие за баня", 347:"Тоалетна чиния", 341:"Част за казанче", 349:"Част за вграждане",
    345:"Седалка за тоалетна", 337:"Биде", 343:"Писоар", 348:"Мивка", 350:"Сифон",
    346:"Смесител", 340:"Душ или принадлежност за душ", 338:"Вана", 351:"Изделие за душ зоната",
    342:"Мебел или огледало за баня", 336:"Аксесоар за баня", 344:"Резервна част за баня",
    335:"Комплект за баня", 339:"Изделие за баня",
}
bath_type = {
    "тоалетни чинии":347,"казанчета и структури":341,"части за вграждане":349,"седалки и капаци":345,
    "седалки":345,"бидета":337,"писоари":343,"умивалници":348,"сифони":350,"смесители":346,
    "душове и душ системи":340,"вани":338,"паравани и душ кабини":351,"душ корита и прегради":351,
    "мебели":342,"аксесоари":336,"резервни части":344,"промо комплекти":335,"комплекти (промо)":335,
}
# Order matters: recognize components before assemblies they mention.
bath_rules = [
    (r"(?:промо\s*(?:пакет|комплект)|\bпакет\b).{0,110}(?:тоалетн|rimless|конзолн|керамика|duplo|duofix)", "Комплект за тоалетна"),
    (r"(?:промо\s*(?:пакет|комплект)).{0,90}(?:душ|сместител|смесител)", "Комплект за душ"),
    (r"тяло за вграж|вградено тяло|вътрешно тяло|монтажно тяло", "Тяло за вграждане"),
    (r"външна част|външен комплект|външен панел", "Външна част за монтаж"),
    (r"монтажен комплект|комплект за свързване|крепеж|фиксиращ комплект|крепежн", "Монтажен комплект"),
    (r"пълнещ вентил|пълнещ механиз", "Пълнещ вентил за казанче"),
    (r"изпускателен вентил|изпразващ механиз", "Изпускателен механизъм за казанче"),
    (r"ъглов вентил|спирателен вентил|ъглов кран", "Спирателен кран"),
    (r"(?:бутон|плоча|платка) за (?:структур|казанч|промив)|(?:^|\s)активатор за", "Бутон за промиване"),
    (r"рамка за вграждане|структура за|структура со|структура .{0,36}вграж", "Рамка за вграждане"),
    (r"тоалетно казанче|вградено казанче|казанче за|казанче с", "Тоалетно казанче"),
    (r"държач за (?:резервна )?тоалетна хартия|поставка за (?:резервна )?тоалетна хартия", "Държач за тоалетна хартия"),
    (r"четка за тоалетна|тоалетна четка|четка за wc", "Тоалетна четка"),
    (r"хавлий|хавлии|за кърпи|за хавли|кърподърж", "Държач за кърпи"),
    (r"сапунер|поставка за сапун", "Сапунерка"),
    (r"диспенс[еа]р за сапун|дозатор за сапун", "Дозатор за сапун"),
    (r"държач за душ|окачалка за душ|душ окачалка|душ\s+държач", "Държач за душ"),
    (r"душ\s+рамо|рамо за (?:душ|фиксиране|душ глава)|рамо стен", "Рамо за душ"),
    (r"шлаух|маркуч за душ|душ маркуч", "Маркуч за душ"),
    (r"душ\s+тръба|стойка за душ|тръбно окачване", "Стойка за душ"),
    (r"душ корито|поддушово корито|корито за душ", "Душ корито"),
    (r"стенен параван|фиксиран параван|преграден панел|\\bпараван", "Параван за душ"),
    (r"врата.{0,35}(?:душ кабина|монтаж в ниша)", "Врата за душ"),
    (r"душ кабина", "Душ кабина"),
    (r"пиедестал|полуконзола за (?:умивалник|мивка)", "Опора за мивка"),
    (r"седалка за (?:wc|тоалетн)|капак за (?:wc|тоалетн)|(?:седалка|капак) (?:с|за).{0,16}(?:панти|меко|плавно)", "Седалка за тоалетна"),
    (r"(?:вентил|изпразнител) за (?:умивалник|мивка|вана)|click.clack|клик.клак", "Клапа за оттичане"),
    (r"сифон за|^сифон|подов сифон", "Сифон"),
    (r"хигиен[еа]н душ|хгиенен душ|интимен душ", "Хигиенен душ"),
    (r"душ система|душ[- ]?(?:с-ма|система)|душ колона|душ комплект|комплект за душ", "Душ система"),
    (r"душ пита|душ глава|горен душ|статичен душ|душ панел", "Горен душ"),
    (r"ръчен душ|подвижен душ|душ слушалка|\\bслушалка", "Ръчен душ"),
    (r"(?:кухнен[сц]\w*|за кухня|кухн\w*).*?(?:смес[ие]с?ител|кран)|(?:смес[ие]с?ител|кран).*?(?:за кухня|кухненск)", "Смесител за кухня"),
    (r"смес[ие]с?ител.{0,35}(?:вана)", "Смесител за вана"),
    (r"смес[ие]с?ител.{0,35}биде", "Смесител за биде"),
    (r"смес[ие]с?ител.{0,40}душ", "Смесител за душ"),
    (r"(?:смес[ие]с?ител|чешма|кран).{0,45}(?:мивка|умивалник)", "Смесител за мивка"),
    (r"смес[ие]с?ител", "Смесител"),
    (r"шкаф|базов модул|долен модул|мебел", "Шкаф за баня"),
    (r"огледало", "Огледало за баня"),
    (r"(?:кухн\w*|за кухня).{0,30}мивка|мивка.{0,30}(?:за кухня|кухн\w*)", "Кухненска мивка"),
    (r"(?:мивка|умивалник).{0,45}под плот", "Мивка под плот"),
    (r"(?:мивка|умивалник).{0,45}(?:върху плот|за плот)", "Мивка за плот"),
    (r"(?:мивка|умивалник).{0,45}(?:стенен монтаж|за стена)|(?:стенен|стенна) (?:мивка|умивалник)", "Мивка за стена"),
    (r"\\b(?:мивка|умивалник)", "Мивка"),
    (r"тоалетна чиния|конзолна тоалетна|тоалетна .{0,12}римлес|wc чиния", "Тоалетна чиния"),
    (r"\\bписоар", "Писоар"), (r"\\bбиде", "Биде"),
    (r"свободностояща вана", "Свободностояща вана"), (r"\\bвана\\b", "Вана"),
    (r"държач|поставка|закачалка|окачалка", "Държач за баня"),
    (r"\\bфилтър", "Филтър за вода"), (r"\\bадаптер", "Адаптер"),
]
bath_rules = [(re.compile(pattern.replace(r"\\b", r"\b").replace("смес[ие]с?ител", r"(?:смес(?:и|еси)тел|смес\.)"), re.I), label) for pattern,label in bath_rules]
broad = {"Изделие за баня","Част за казанче","Част за вграждане","Душ или принадлежност за душ","Изделие за душ зоната","Мебел или огледало за баня","Аксесоар за баня","Резервна част за баня","Комплект за баня"}
component_types = {336,339,341,344,349,350}
identity = {
    "Кухненска мивка", "Мивка под плот","Мивка за плот","Мивка за стена",
    "Смесител за кухня","Смесител за мивка","Смесител за биде","Смесител за душ","Смесител за вана",
    "Бутон за промиване","Ядро за вграждане","Тяло за вграждане","Рамка за вграждане",
    "Тоалетно казанче","Държач за кърпи","Държач за тоалетна хартия","Дозатор за сапун","Сапунерка",
    "Ръчен душ","Горен душ","Рамо за душ","Маркуч за душ","Душ корито","Душ система",
    "Параван за душ","Врата за душ","Душ кабина","Огледало за баня","Шкаф за баня","Седалка за тоалетна"
}
def num(category):
    return int(category.split("-")[-1])

def label_for(item):
    cid = num(item["categoryId"])
    parent = num(root(item["categoryId"]))
    name = item["name"].lower()
    first = item["variants"][0]
    if parent == 70:
        if re.search(r"сгъваем", name) or cid == 141: return "Сгъваема врата"
        if re.search(r"стъклена врата|врата изцяло от стъкло", name): return "Стъклена интериорна врата"
    if parent == 352 and cid == 395: return "Дръжка за стъклена врата"
    if parent == 285:
        if "плъзгащ" in name and "систем" in name: return "Система за плъзгаща врата"
        if "сгъваем" in name and "систем" in name: return "Система за сгъваща се врата"
    if cid == 334:
        if "корниз" in name: return "Декоративен корниз"
        if re.search(r"led|осветлен", name): return "Перваз за осветление"
    if parent == 106:
        text = name + " " + first["name"].lower()
        if "гранитогрес" in text: return "Плочка от гранитогрес"
        if "фаянс" in text: return "Фаянсова плочка"
        if "мозайка" in text: return "Плочка мозайка"
        return "Плочка"
    if parent == 271:
        for pattern, label in [
            ("тактил", "Релефен елемент за ориентиране"), ("стъпал", "Профил за стъпало"),
            ("изтривалк", "Входна изтривалка"), ("стенни протектор", "Предпазител за стена"),
            ("лайсни", "Подова лайсна"), ("машини", "Инструменти за подготовка на пода"),
            ("предпазни", "Помощни и предпазни средства"), ("ръчни", "Ръчни инструменти"),
            ("монтаж", "Инструменти за полагане на настилка")]:
            if pattern in name: return label
    if cid == 49:
        if re.search(r"(?<!\w)spc(?!\w)", name+" "+first["name"].lower()): return "Винилова настилка с твърдо ядро"
    if parent != 280: return fixed.get(cid, fixed.get(parent, "Изделие за интериор"))
    attr = item["attributes"]
    mount = plain(attr.get("Монтаж")).lower()
    source_type = bath_type.get(plain(attr.get("Тип")).lower(), cid)
    lexical = next((label for pattern,label in bath_rules if pattern.search(name)), None)
    if re.search(r"шумозаглуш|шумоизол", name) and not re.search(r"тоалетна чиния",name): return "Шумоизолираща част"
    if re.search(r"комплект|промо\s*пакет", name) and re.search(r"duplo|duofix|rapid\s*sl|solido|active one|prosys|\bwc\b|rimless|конзолна тоалетна|вис\.т\.", name):
        return "Комплект за тоалетна"
    if re.search(r"\b(?:бутон|активатор)\b",name) and source_type == 341 and not re.search(r"\bказанче\b", name): return "Бутон за промиване"
    if re.search(r"\bчучур\b", name) and not re.search(r"смес(?:и|еси)тел.{0,60}чучур|с чучур|въртящ",name): return "Чучур за смесител"
    if re.search(r"панел за.{0,30}вана",name): return "Панел за вана"
    if re.search(r"\bстенно коляно\b|стенен изход за вода",name): return "Стенна връзка за душ"
    if re.search(r"рамо от таван|таванно рамо",name) and not re.search(r"душ (?:глава|пита)",name): return "Таванно рамо за душ"
    if re.search(r"кошче|кош за отпадъци",name): return "Кошче за баня"
    if re.search(r"дозатор за (?:течен )?сапун|дозатор с държач",name): return "Дозатор за сапун"
    if re.search(r"комплект.{0,25}аксесоари|аксесоари за вана",name): return "Комплект аксесоари за баня"
    if re.search(r"вътрешна \+ външна част|вътрешна и външна част",name):
        lexical = next((label for pattern,label in bath_rules if label.startswith("Смесител") and pattern.search(name)),None)
    if source_type == 346:
        mixer = next((label for pattern,label in bath_rules if label.startswith("Смесител") and pattern.search(name)),None)
        if lexical in {"Клапа за оттичане","Маркуч за душ","Държач за баня","Горен душ","Ръчен душ"} and mixer: return mixer
        if not mixer and re.search(r"стоящ.{0,10}(?:за мивка|за умивалник)|изтеглящ се душ",name): return "Смесител за мивка"
    if source_type in {347,337,345} and lexical in {"Бутон за промиване","Монтажен комплект","Тоалетно казанче","Външна част за монтаж","Рамка за вграждане"}: return lexical
    if source_type == 337 and re.search(r"тоалетна чиния", name): return "Тоалетна чиния с функция биде"
    if source_type == 348 and re.search(r"стояща?\s+за (?:мивка|умивалник)|смесител",name) and not re.search(r"мивка и смесител",name): return "Смесител за мивка"
    if source_type == 348:
        if lexical == "Мивка" and "стенен монтаж или" in name: return "Мивка"
        if lexical == "Мивка" and re.search(r"вграждане (?:в|на) плот",name): return "Мивка за вграждане"
        if lexical == "Мивка" and ("стенен монтаж" in name or "в/у плот" in name):
            return "Мивка за плот" if "в/у плот" in name else "Мивка за стена"
        if lexical in {"Кухненска мивка","Мивка под плот","Мивка за плот","Мивка за стена","Опора за мивка"}: return lexical
        if "под плот" in mount: return "Мивка под плот"
        if "върху плот" in mount: return "Мивка за плот"
        if "стенен" in mount: return "Мивка за стена"
        return "Мивка"
    if source_type == 347 and lexical not in {"Комплект за тоалетна","Монтажен комплект", "Седалка за тоалетна"}:
        return "Окачена тоалетна чиния" if "конзол" in name or "окачен" in name or "висящ" in name else "Тоалетна чиния"
    if source_type in {337,338,343,345,350}:
        if lexical in {"Свободностояща вана","Клапа за оттичане","Тяло за вграждане","Монтажен комплект"}: return lexical
        return bath[source_type]
    if source_type in {346,340} and lexical in {"Мивка","Вана","Биде","Писоар"}:
        lexical = None
    if lexical: return lexical
    return bath.get(source_type, "Изделие за баня")

room_lists = {
    "hol":"хол", "spalnya":"спалня", "kabinet":"кабинет", "koridor":"коридор",
    "kuhnya":"кухня", "banya":"баня", "terasa":"тераса",
}
intro_personal = {
    "Мивка за стена":"Мивка за закрепване към стената на банята.",
    "Мивка за плот":"Мивка, която се поставя върху плота в банята.",
    "Мивка под плот":"Мивка, която се монтира под плота.",
    "Смесител за мивка":"Смесител за подаване на топла и студена вода при мивката.",
    "Смесител за кухня":"Смесител за кухненската мивка.",
    "Смесител за вана":"Смесител за водата при ваната.",
    "Смесител за душ":"Смесител за водата в душ зоната.",
    "Смесител за биде":"Смесител за биде в банята.",
    "Окачена тоалетна чиния":"Тоалетна чиния, която се закрепва към стената и оставя пода под нея свободен.",
    "Душ корито":"Корито, което събира водата в душ зоната.",
    "Параван за душ":"Параван, който ограничава пръските извън душ зоната.",
    "Бутон за промиване":"Бутон, с който се пуска водата от казанчето.",
    "Рамка за вграждане":"Монтажна рамка за скритите части в банята.",
    "Сапунерка":"Поставка за твърд сапун до мивката.",
    "Дозатор за сапун":"Дозатор за течен сапун до мивката.",
    "Държач за кърпи":"Държач, с който кърпите остават подръка в банята.",
    "Държач за тоалетна хартия":"Държач за ролка до тоалетната.",
    "Подов перваз":"Перваз, който завършва ръба между пода и стената.",
    "Подова лайсна":"Лайсна за завършек на подовата настилка.",
    "Терасова дъска":"Дъска за под на тераса или друга открита зона.",
    "Сгъваема врата":"Интериорна врата, която се сгъва при отваряне.",
    "Релефен дървен панел":"Дървен панел, който придава релеф на стената.",
    "Стенна облицовка на ролка":"Материал на ролка за облицоване на стена.",
    "Мокет на плочи":"Текстилна настилка от отделни плочи.",
    "Мокет на ролка":"Текстилна настилка за полагане на руло.",
    "Мокет с печат":"Текстилна настилка с отпечатан рисунък.",
    "Фаянсова плочка":"Фаянсова плочка за облицовка на стена.",
    "Подложка за настилка":"Подложка за полагане под настилката.",
    "Каса за врата":"Рамка за монтиране на интериорна врата.",
    "Дръжка за врата":"Дръжка за отваряне и затваряне на интериорна врата.",
    "Изкуствена трева":"Настилка с вид на трева за открито.",
    "Комплект за тоалетна":"Комплект с части за тоалетната зона в банята.",
    "Комплект за душ":"Комплект за душ зоната в банята.",
    "Маркуч за душ":"Гъвкава връзка между душа и извода за вода.",
    "Душ система":"Комплект за подаване на вода в душ зоната.",
    "Ръчен душ":"Подвижен душ за насочване на струята с ръка.",
    "Горен душ":"Душ за монтаж над мястото за къпане.",
    "Огледало за баня":"Огледало за зоната около мивката.",
    "Шкаф за баня":"Шкаф за подреждане на принадлежностите в банята.",
    "Кухненска мивка":"Мивка за кухненския плот.",
    "Стенен панел":"Панел за облицоване на стена.",
    "Мивка за вграждане":"Мивка, която се вгражда в изрязан отвор на плота.",
    "Плочка от гранитогрес":"Гранитогресна плочка за облицовка.",
    "Плочка мозайка":"Плочка с мозаечен рисунък.",
    "Сифон":"Сифон за отвеждане на водата към канализацията.",
    "Тяло за вграждане":"Скрита монтажна част за съвместимо изделие.",
    "Външна част за монтаж":"Видимата част на изделие за монтаж.",
    "Декоративен корниз":"Профил за декоративно оформяне на ръб.",
    "Перваз за осветление":"Перваз с място за осветление.",
    "Система за плъзгаща врата":"Система, която води крилото при плъзгане.",
    "Система за сгъваща се врата":"Система за отваряне със сгъване на крилото.",
}
finish_values = {
    "хром":"хром", "хром мат":"матов хром", "черен мат":"черен мат", "бял мат":"бял мат",
    "бял гланц":"бял гланц", "черна коприна":"черна коприна", "бял":"бяло", "черен":"черно",
    "сив":"сиво", "неръждаема стомана":"неръждаема стомана", "шлифован бронз":"шлифован бронз",
    "шлифован месинг":"шлифован месинг", "шлифован никел":"шлифован никел", "розово злато":"розово злато",
    "шлифован черен хром":"шлифован черен хром", "титаниево черно":"титаниево черно",
    "злато":"златисто", "шлифовано злато":"шлифовано златисто"
}
name_finish = {
    "black matt":"черен мат","matt black":"черен мат","черен мат":"черен мат", "бял мат":"бял мат",
    "matt white":"бял мат","white matt":"бял мат", "glossy white":"бял гланц","бял гланц":"бял гланц",
    "brushed bronze":"шлифован бронз","шлифован бронз":"шлифован бронз",
    "rose gold":"розово злато","розово злато":"розово злато","chrome":"хром","хром":"хром"
}
mount_values = {
    "за вграждане":"Монтира се вградено.",
    "стенен":"Закрепва се към стената.",
    "стенен, за вграждане":"Монтира се в стената.",
    "таванен":"Монтира се на тавана.",
    "за вграждане, таванен":"Вгражда се в тавана.",
    "върху плот":"Монтира се върху плот.",
    "под плот":"Монтира се под плот.",
    "под плот, за вграждане":"Вгражда се под плота.",
    "свободностоящ":"Поставя се свободно.",
}
functions = [
    (r"плавно затваряне|soft.close", "Затваря се плавно."),
    (r"безконтактен|безконтактно", "Пуска водата без докосване."),
    (r"термостат", "Позволява да зададете температурата на водата."),
    (r"изтеглящ се душ|изтегляща се", "Изтеглящият се накрайник помага да насочите струята."),
    (r"двойно промиване|двоен бутон", "Има избор между две количества вода за промиване."),
    (r"rimless|без ръб", "Чинията е без вътрешен ръб, което улеснява почистването."),
    (r"лед осветление|led осветление", "Има вградено осветление."),
]
tone_values = {"white":"бял тон","light":"светъл тон","natural":"естествен тон","grey":"сив тон","dark":"тъмен тон"}
material_words = {"керамика","метал","неръждаема стомана","пластмаса","стъкло","алуминий","месинг","акрил","стомана"}

def known(item, key):
    value = item["characteristics"].get(key, {})
    return value.get("value") if value.get("confident") else None

def exact_finish(item, variant=None):
    if variant:
        name = " ".join(filter(None,[variant.get("colorName"),variant["name"]])).lower()
        for token, value in name_finish.items():
            if re.search(r"(?<!\w)"+re.escape(token)+r"(?!\w)", name): return value
    return finish_values.get(plain(item["attributes"].get("Покритие")).lower())

def common_dimensions(item):
    variants = item["variants"]
    sizes = {v["formatLabel"] for v in variants}
    if len(sizes) == 1 and None not in sizes and "" not in sizes:
        if item["sectionId"] != "bath" or item["categoryId"] == "cat-106": return sizes.pop()

def summary_for(item, label):
    options = item["variants"]
    attr = item["attributes"]
    name = item["name"].lower()
    mount = plain(attr.get("Монтаж")).lower()
    evidence = plain(attr.get("Функции")).lower() + " " + name
    start = intro_personal.get(label, label + ".")
    if item["sectionId"] == "bath" and item["categoryId"] != "cat-106":
        if len(options) == 1 and label not in broad:
            if "забавено падане" in evidence and label in {"Окачена тоалетна чиния","Тоалетна чиния","Седалка за тоалетна"}:
                return start + " Седалката се спуска плавно.", True
            if label == "Душ система" and re.search(r"ръчен душ|слушалка", name) and re.search(r"душ пита|горен душ|душ глава", name):
                return start + " Включва горен и ръчен душ.", True
            if label == "Кухненска мивка" and "отцедник" in name:
                return start + " Има отцедник до коритото.", True
            if label == "Смесител за мивка" and "въртящ" in name:
                return start + " Чучурът се завърта.", True
            if label == "Шкаф за баня" and re.search(r"две чекмеджета|2 чекмеджета", name):
                return start + " Двете чекмеджета отделят принадлежностите за баня.", True
        if len(options) == 1:
            for pattern, line in functions:
                if label in broad or (pattern.startswith("rimless") and label not in {"Тоалетна чиния","Окачена тоалетна чиния"}):
                    continue
                if re.search(pattern,evidence) and line not in start:
                    return start + " " + line, True
        if mount in mount_values and label not in intro_personal and mount != "стоящ":
            return start + " " + mount_values[mount], True
        material = plain(attr.get("Материал")).lower()
        if material in material_words:
            return start + " Материалът е " + material + ".", True
        finish = exact_finish(item, options[0]) if len(options) == 1 else None
        if finish:
            return start + " Завършекът е " + finish + ".", True
        explicit = re.search(r"\d+(?:[.,]\d+)?(?:\s*[xх×*]\s*\d+(?:[.,]\d+)?){1,2}\s*(?:см|мм|cm|mm)(?!\w)", name)
        if explicit and len(options) == 1:
            return start + " Посоченият размер е " + explicit.group().replace("cm","см").replace("mm","мм").replace("*"," × ") + ".", True
    else:
        rooms = known(item, "rooms") or []
        place = ", ".join(room_lists[r] for r in rooms if r in room_lists) if rooms else ""
        if item["sectionId"] == "floors" and place and label not in intro_personal:
            picked = [room_lists[r] for r in ("hol","spalnya","kuhnya","koridor","kabinet","banya") if r in rooms][:3]
            start = label + " за " + ", ".join(picked[:-1]) + (" и " if len(picked)>1 else "") + picked[-1] + "." if picked else start
        if label == "Ламинат" and known(item,"plankKind") == "herringbone":
            return start + " Дъските са за редене в рисунък „рибена кост“.", True
        if label == "Ламинат" and re.search(r"(?<!\w)ac4(?!\w)", name):
            return start + " Обозначението AC4 е за устойчивост на изтриване на повърхността.", True
        if label == "Винилова настилка с твърдо ядро":
            return "Винилова настилка с твърдо ядро (SPC).", True
        if label.startswith("Терасова дъска") and re.search(r"релеф|набразден", name):
            return start + " Повърхността е релефна.", True
        if known(item,"underfloorHeating") is True:
            return start + " Подходящ за полагане върху подово отопление.", True
        if known(item,"moisture") == "kitchen" and "кухня" not in start:
            return start + " Подходящ е и за кухня.", True
        if known(item,"moisture") == "bathroom":
            return start + " В данните е посочен и за баня.", True
        if "шумоизолираща" in name and label == "Подложка за настилка":
            return start + " Предназначена е да ограничава шума.", True
        if "без фалц" in name:
            return start + " При вариант без фалц крилото не застъпва касата.", True
        if "с фалц" in name:
            return start + " При вариант с фалц ръбът на крилото застъпва касата.", True
        if item["categoryId"] == "cat-106":
            if re.search(r"\b(?:glossy|polished|гланц|полирана)\b",name):
                return start + " Повърхността е лъскава.", True
            if re.search(r"\b(?:matt|matte|матова|матов)\b",name):
                return start + " Повърхността е матова.", True
            if len(options) == 1 and re.search(r"\b(?:дървесен|дървесна|wood plank|wood look)\b",name):
                return start + " Рисунъкът напомня дървесни дъски.", True
            if len(options) == 1 and re.search(r"\b(?:calacatta|statuario|мраморен|мраморна)\b",name):
                return start + " Декорът напомня мрамор.", True
        dimension = common_dimensions(item)
        if dimension:
            if re.fullmatch(r"\d+(?:[.,]\d+)?\s+мм", dimension) and options[0]["format"].get("thicknessMm"):
                return start + " Посочената дебелина е " + dimension + ".", True
            return start + " Размерът е " + dimension + ".", True
        if place: return start, True
    distinct_colors = {v["colorName"] for v in options if v.get("colorName")}
    distinct_sizes = {v["formatLabel"] for v in options if v.get("formatLabel")}
    if len(distinct_colors) > 1:
        return start + " Можете да сравните цветовите варианти.", True
    if len(distinct_sizes) > 1 and item["sectionId"] != "bath":
        return start + " Предлага се в различни формати.", True
    return start, False

def alt_for(item, variant, label):
    # The title wins over separate maker attributes when the supplier records conflict.
    name = re.sub(r"\bпромо\b|\bпромоция\b", "", item["name"], flags=re.I)
    for code in (variant.get("code"),item["variants"][0].get("code")):
        if code and len(code) > 3:
            name = re.sub(r"(?<!\w)" + re.escape(code) + r"(?!\w)", "", name, flags=re.I)
    name = re.sub(r"\s+[A-Z]{0,3}\d[0-9A-Z.]{4,}\s*$", "", name)
    name = re.split(r"[,;]|\s+\d+(?:[.,]\d+)?\s*[/×*]\s*\d+", name, maxsplit=1)[0].strip(" ,-–/'")
    product_words = r"(?:кухненск\w*\s+мивка|конзолн\w*\s+тоалет|окачен\w*\s+тоалет|смесител|ръчен душ|душ пита|шлаух|умивалник|порцеланов\w*\s+умивалник|държач|тоалетна чиния|огледало|диспенсер)"
    match = re.match(r"^([A-Za-zÀ-ž][^А-Яа-яЍѝ]{2,68})\s+" + product_words, name, flags=re.I)
    if match:
        name = match[1]
    name = compact(" ".join(name.split()),69).rstrip(" ,-–/'")
    if name.casefold().startswith(label.casefold()+" "): name = name[len(label):].strip()
    descriptor = None
    finish = exact_finish(item, variant)
    color_name = re.sub(r"\s+(?:дървен|ламинат|паркет|плочка)$", "", plain(variant.get("colorName")), flags=re.I)
    if finish:
        descriptor = finish
    elif color_name and len(color_name) <= 35 and not re.fullmatch(r"[\d ./-]+",color_name):
        descriptor = color_name
    else:
        tone = variant.get("tone") or {}
        if tone.get("confident"): descriptor = tone_values.get(tone.get("value"))
    if descriptor and descriptor.casefold() in name.casefold(): descriptor = None
    return " · ".join(part for part in (label, name if name.casefold() != label.casefold() else None, descriptor) if part)

def line(value):
    return value.replace("|", r"\|").replace("\n", " ")



def compact(value, limit):
    if len(value) <= limit: return value
    return value[:limit].rsplit(" ",1)[0].rstrip(" ,–-:;") or value[:limit]

def category_copy(category):
    code = num(category["id"])
    parent = num(root(category["id"]))
    known_copy = local_categories.get(code)
    if known_copy:
        name, intro = known_copy
        meta = intro if len(intro) <= 155 else intro.split(". ")[0].rstrip(".") + ". Сравнете моделите в каталога на М2 Флорингс."
        if len(meta) > 155: meta = intro.split(". ")[0].rstrip(".") + "."
    elif parent == 70:
        name = "Врати " + re.sub(r"\s*\([^)]*\)", "", category["name"]).strip()
        if "сгъваема" in category["name"].lower():
            intro = "Това е серия сгъваеми врати. Проверете колко място остава свободно при отваряне и дали касата е подходяща за отвора."
        elif "без фалц" in category["name"].lower():
            if "с и без фалц" in category["name"].lower():
                intro = "Сравнете двата начина, по които крилото ляга към касата. При врата с фалц ръбът застъпва касата, а при вариант без фалц линията е равна."
            elif "обратен" in category["name"].lower():
                intro = "Уточнете от коя страна искате да се вижда равна линия между крилото и касата. Сверете и посоката на отваряне спрямо стаята."
            else:
                intro = "При тези врати крилото и касата са в една равнина от видимата страна. Уточнете посоката на отваряне и размера на отвора."
        elif "с фалц" in category["name"].lower():
            intro = "При тези врати ръбът на крилото застъпва касата. Проверете посоката на отваряне и коя каса отговаря на Вашата стена."
        else:
            intro = "Погледнете как покритието стои до пода и стената. При избор на модел проверете какви каса, дръжка и посока на отваряне са подходящи."
        meta = name + " в каталога на М2 Флорингс. Сравнете покритията и уточнете касата и монтажа за Вашия отвор."
    elif parent == 352:
        name = "Дръжки " + category["name"]
        direct = by_cat[category["id"]]
        finishes = {v["colorName"] for s in direct for v in s["variants"] if v["colorName"]}
        if len(finishes) > 1:
            intro = "Сравнете покритията на тази дръжка до цвета на вратата. Проверете и какъв комплект е нужен за бравата на Вашия модел."
        else:
            intro = "Сравнете силуета на дръжката с линията на крилото. Проверете с какъв отвор, брава и монтаж трябва да се съчетае."
        meta = name + " за интериорни врати. Сравнете покритието и уточнете как се монтира на Вашата врата."
    else:
        name = category["name"]
        intro = "Започнете от помещението и задачата, за която търсите изделие. Проверете размерите и условията за монтаж на конкретния модел."
        meta = name + " в каталога на М2 Флорингс. Проверете размерите и условията за монтаж на конкретния модел."
    suffix = " | М2 Флорингс"
    title = compact(name,60-len(suffix)) + suffix
    meta = compact(meta,154).rstrip(".") + "."
    return {"intro":intro, "seoTitle":title, "metaDescription":meta}

def generate():
    labels, summaries, alts, category_drafts = {}, {}, {}, {}
    short, generic, no_photos, gaps_categories = [], [], [], []
    for item in series:
        sid = item["id"]
        label = label_for(item)
        labels[sid] = label
        summaries[sid], known_fact = summary_for(item, label)
        if not known_fact: short.append(item)
        if label in broad or label == "Изделие за интериор": generic.append(item)
        for option in item["variants"]:
            alts[option["id"]] = alt_for(item, option, label) if option["images"] else None
            if not option["images"]: no_photos.append((item,option))
    for cid, category in categories.items():
        category_drafts[cid] = category_copy(category)
        nested = [s for child in categories if categories[child]["parentId"] == cid for s in by_cat[child]]
        reasons = []
        if not plain(category.get("description")):
            reasons.append("Липсва собствено описание. Уводът стъпва на категорията и наличните серии.")
        if not by_cat[cid] and not nested and num(cid) not in {36,284}:
            reasons.append("Няма директни серии или серии в непосредствените подкатегории.")
        if reasons: gaps_categories.append((category, " ".join(reasons)))
    write("product-types.json", labels)
    write("series-summaries.json", summaries)
    write("image-alt.json", alts)
    write("category-intros.json", category_drafts)

    parts = [
        "# Липсващи или непълни данни", "",
        "Отчет за локалния каталог. Данните са достатъчни за въвеждащ текст дори при част от категориите без собствено описание. Тук са отбелязани и случаите, в които може да се добави потвърден факт при редакция.", "",
        f"- {len(short)} серии с кратко описание без втора потвърдена характеристика.",
        f"- {len(generic)} серии с широко наименование, защото видът не се уточнява надеждно.",
        f"- {len(no_photos)} варианта без първична снимка в каталога.",
        f"- {len(gaps_categories)} категории с непълни източници.", "",
        "Категориите „Промоции“ и „Разпродажба“ събират оферти от каталога и не се оценяват по директно зачислени серии. Alt текстовете са съставени по продуктовите данни. Точният ракурс, съдържанието на колажи и технически чертежи изискват отделен визуален преглед.", "",
        "## Серии с кратко описание", "",
        "| ID | Серия | Какво липсва |", "|---|---|---|",
    ]
    parts += [f"| {s['id']} | {line(s['name'])} | Сигурна характеристика или вариант, с който да се обясни разликата при избор. |" for s in short]
    parts += ["", "## Серии с общ етикет", "", "| ID | Серия | Етикет |", "|---|---|---|"]
    parts += [f"| {s['id']} | {line(s['name'])} | {labels[s['id']]} |" for s in generic]
    parts += ["", "## Варианти без първична снимка", "", "| Вариант | Серия | Име |", "|---|---|---|"]
    parts += [f"| {v['id']} | {s['id']} | {line(v['name'])} |" for s,v in no_photos]
    parts += ["", "## Категории", "", "| ID | Категория | Какво липсва |", "|---|---|---|"]
    parts += [f"| {c['id']} | {line(c['name'])} | {reason} |" for c,reason in gaps_categories]
    (HERE/"gaps.md").write_text("\n".join(parts)+"\n", encoding="utf-8")
    print(f"Drafted {len(labels)} series, {len(category_drafts)} categories and {len(alts)} alt entries.")
    print(f"Short: {len(short)}. Broad: {len(generic)}. No photo: {len(no_photos)}. Category gaps: {len(gaps_categories)}.")

if __name__ == "__main__":
    # The hyphenated file is content data and is executable only as part of this draft generator.
    import runpy
    local_categories = runpy.run_path(str(HERE/"category-copy.py"))["COPY"]
    generate()

