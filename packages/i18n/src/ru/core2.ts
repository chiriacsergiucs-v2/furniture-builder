/** Russian text for core2 (ADR-156). Key: the English text; value: the Russian text. */
export const ru_core2 = {
  oven: 'духовой шкаф',
  microwave: 'микроволновая печь',
  fridge: 'холодильник',
  dishwasher: 'посудомоечная машина',
  hob: 'варочная панель',
  other: 'другое',
  'A material used by this cabinet does not exist in the design.':
    'Материал, который использует этот шкаф, отсутствует в проекте.',
  '{s} mm handle does not fit on {part} ({along} mm).':
    'Ручка {s} мм не помещается на детали «{part}» ({along} мм).',
  'Cabinet {w}×{h}×{d} mm is too small for {t} mm panels.':
    'Шкаф {w}×{h}×{d} мм слишком мал для плит толщиной {t} мм.',
  'Plinth setback must be between 0 and the carcass depth.':
    'Отступ цоколя должен быть от 0 до глубины корпуса.',
  'A doubled top applies to a full top panel; the two top rails stay single.':
    'Двойная крышка применяется только к сплошной крышке; две верхние планки остаются одинарными.',
  'Top rails {rd} mm deep do not fit a {d} mm deep carcass.':
    'Верхние планки глубиной {rd} мм не помещаются в корпус глубиной {d} мм.',
  'A floor cabinet without a bottom has nothing to stand its contents on; this is meant for units over a cooker hood.':
    'У напольного шкафа без дна содержимому не на что опираться; так делают только шкафы над вытяжкой.',
  'A closed cell cannot also have a front or an appliance niche: remove the front, the niche or the closed panel.':
    'У закрытой ячейки не может быть фасада или ниши для техники: уберите фасад, нишу или глухую панель.',
  'A closed panel on the rear needs a piece with no back.':
    'Глухая панель сзади возможна только у изделия без задней стенки.',
  'A cabinet needs a top or a bottom: with neither, nothing ties its sides together.':
    'Шкафу нужна крышка или дно: без них боковины ничем не связаны.',
  'A cabinet without a top needs a worktop or a cover fixed over it to tie the sides together.':
    'Шкафу без крышки нужна столешница или накладка, закреплённая сверху, чтобы связать боковины.',
  'Back inset does not fit in the carcass depth.':
    'Утопленная задняя стенка не помещается в глубину корпуса.',
  'Hanging brackets usually need the back set in about 15–20 mm; check the bracket datasheet.':
    'Для навесов задняя стенка обычно утоплена примерно на 15–20 мм; сверьтесь с техпаспортом навеса.',
  'This space has no room left inside it.': 'Внутри этого отсека не осталось места.',
  'Doors are placed inside a space that already has doors.':
    'Дверцы стоят внутри отсека, у которого уже есть дверцы.',
  'Sliding doors run in front of the carcass; the inset front style does not apply to them.':
    'Раздвижные дверцы идут перед корпусом; вкладной фасад к ним не применяется.',
  'A {track} mm track is too shallow for two {tf} mm door planes.':
    'Направляющая {track} мм слишком мелкая для двух плоскостей дверец по {tf} мм.',
  'Overlap {ov} mm does not suit {n} doors on {w} mm.':
    'Нахлёст {ov} мм не подходит для {n} {n|дверцы|дверец|дверец} на {w} мм.',
  'Door {w}×{h} mm is too small.': 'Дверца {w}×{h} мм слишком мала.',
  'Flap {w}×{h} mm is too small.': 'Откидной фасад {w}×{h} мм слишком мал.',
  'Choose the lift-up system for this {w}×{h} mm front from its datasheet and name it here.':
    'Подберите подъёмный механизм для этого фасада {w}×{h} мм по его техпаспорту и укажите его здесь.',
  'Choose the flap stay for this {w}×{h} mm front from its datasheet and name it here.':
    'Подберите стай для этого откидного фасада {w}×{h} мм по его техпаспорту и укажите его здесь.',
  'No depth left behind the inset doors.': 'За вкладными дверцами не осталось глубины.',
  'The {kind} niche {w}×{h}×{d} mm does not fit in {iw}×{ih}×{id} mm.':
    'Ниша ({kind}) {w}×{h}×{d} мм не помещается в {iw}×{ih}×{id} мм.',
  'Shelf count must be a whole number from 0 to {max}.':
    'Число полок должно быть целым от 0 до {max}.',
  '{n} shelves do not fit in {h} mm.': 'Полки ({n} шт.) не помещаются в {h} мм.',
  'Shelves would be shallower than 50 mm.': 'Полки получились бы мельче 50 мм.',
  'Adjustable shelves would be narrower than 50 mm.': 'Переставные полки получились бы уже 50 мм.',
  'Rail position is outside the space.': 'Штанга расположена вне отсека.',
  'Only {h} mm of height for hanging.': 'Для вешалок всего {h} мм высоты.',
  'Drawer count must be a whole number from 1 to {max}.':
    'Число ящиков должно быть целым от 1 до {max}.',
  '{n} drawers do not fit in {h} mm of height.': 'Ящики ({n} шт.) не помещаются в {h} мм высоты.',
  'No runner length fits {max} mm of depth (available: {list}).':
    'Ни одна длина направляющих не помещается в {max} мм глубины (есть: {list}).',
  'Drawer box would be only {bw} mm wide.': 'Короб ящика получился бы шириной всего {bw} мм.',
  'Give one height per drawer ({n}).': 'Укажите по одной высоте на каждый ящик ({n}).',
  'Drawer heights do not fit in {room} mm of front.':
    'Высоты ящиков не помещаются в {room} мм фасада.',
  'Drawer heights do not fit in {h} mm.': 'Высоты ящиков не помещаются в {h} мм.',
  'Drawer heights add up to {asked} mm but there is {room} mm; the bottom drawer was adjusted. Make one drawer "Share" to absorb the difference.':
    'Высоты ящиков в сумме {asked} мм, а места {room} мм; нижний ящик подогнан. Сделайте один ящик «Доля», чтобы он забирал разницу.',
  'A fixed front needs a drawer front of its own; drawers behind doors have none, so the setting is ignored.':
    'Ложному фасаду нужен собственный фасад ящика; у ящиков за дверцами его нет, поэтому настройка не учитывается.',
  'Drawers behind doors have no front of their own, so they keep their inner front.':
    'У ящиков за дверцами нет собственного фасада, поэтому внутренняя передняя стенка остаётся.',
  'The top drawer is a fixed front, so it has no box to cut around the trap; the U-cut is ignored.':
    'Верхний ящик — ложный фасад, у него нет короба для выреза под сифон; U-вырез не учитывается.',
  'Drawer {i} box would be only {bh} mm high.':
    'Короб ящика {i} получился бы высотой всего {bh} мм.',
  'Drawer {i} box would be only {bh} mm high (front {fh}, slot {slot}, clearance {vc} mm); give it a front of at least {min} mm.':
    'Короб ящика {i} получился бы высотой всего {bh} мм (фасад {fh}, проём {slot}, зазор {vc} мм); дайте ему фасад не меньше {min} мм.',
  'The {g} mm gap leaves no room for fronts on {w}×{h} mm.':
    'Зазор {g} мм не оставляет места для фасадов на {w}×{h} мм.',
  'There is no room for fronts on {w}×{h} mm.': 'На {w}×{h} мм нет места для фасадов.',
  'A {w} × {d} mm notch does not fit a {bw} × {runner} mm drawer box.':
    'Вырез {w} × {d} мм не помещается в короб ящика {bw} × {runner} мм.',
  'Drawer 1 is cut around the trap ({w} × {d} mm notch at the back): check the trap and pipes before cutting.':
    'Ящик 1 вырезан под сифон (вырез {w} × {d} мм сзади): проверьте сифон и трубы перед раскроем.',
  'Drawers behind doors: check hinge and door clearance against the drawer boxes.':
    'Ящики за дверцами: проверьте зазор петель и дверец относительно коробов ящиков.',
  'A split needs at least two parts with one size each.':
    'Для деления нужно минимум две части, у каждой свой размер.',
  'Parts need {asked} mm but {room} mm is left after {n|# divider|# dividers} of {t} mm ({along} mm inside).':
    'Частям нужно {asked} мм, а после {n|# перегородки|# перегородок|# перегородок} по {t} мм остаётся {room} мм (внутри {along} мм).',
  "Part {i}'s share is too small to give it any width.":
    'Доля части {i} слишком мала, чтобы дать ей хоть какую-то ширину.',
  'Fixed sizes add up to {asked} mm but there is {room} mm; the last part was adjusted to {last} mm. Make one part "Share" to absorb the difference.':
    'Фиксированные размеры в сумме {asked} мм, а места {room} мм; последняя часть подогнана до {last} мм. Сделайте одну часть «Доля», чтобы она забирала разницу.',
  'One side of this space has no panel, so its shelves cannot rest on pins; make them fixed.':
    'С одной стороны этого отсека нет панели, поэтому полки не могут лежать на полкодержателях; сделайте их неподвижными.',
  'Shelves {d} mm deep are too shallow for two pin rows {s} mm from their edges.':
    'Полки глубиной {d} мм слишком мелкие для двух рядов полкодержателей в {s} мм от краёв.',
  'This space is {h} mm high: no room for shelf-pin holes {c} mm clear of its top and bottom. Make the shelves fixed or the space taller.':
    'Высота отсека {h} мм: нет места для отверстий под полкодержатели с отступом {c} мм от верха и низа. Сделайте полки неподвижными или отсек выше.',
  'This space has {holes|# shelf-pin hole height|# shelf-pin hole heights} for {n} adjustable shelves: each needs its own. Use fewer shelves, make them fixed or make the space taller.':
    'В отсеке {holes|# уровень отверстий|# уровня отверстий|# уровней отверстий} под полкодержатели, а регулируемых полок {n}: каждой нужен свой. Уменьшите число полок, сделайте их неподвижными или отсек выше.',
  '{n|# desk|# desks}': '{n|# письменный стол|# письменных стола|# письменных столов}',
  '{n|# wardrobe|# wardrobes}': '{n|# шкаф|# шкафа|# шкафов}',
  '{n|# bookcase|# bookcases}': '{n|# книжный шкаф|# книжных шкафа|# книжных шкафов}',
  '{n} tall': '{n|# пенал|# пенала|# пеналов}',
  '{n|# open shelf|# open shelves}':
    '{n|# с открытыми полками|# с открытыми полками|# с открытыми полками}',
  '{n|# drawer|# drawers}@@unit': '{n|# с ящиками|# с ящиками|# с ящиками}',
  '{n} door + shelves': '{n|# с дверцей и полками|# с дверцей и полками|# с дверцей и полками}',
  '{label} must be a whole number of mm above 0.': '{label}: нужно целое число мм больше 0.',
  'Room type': 'Тип комнаты',
  Width: 'Ширина',
  Depth: 'Глубина',
  Height: 'Высота',
  'Tall depth': 'Глубина пеналов',
  'Base height': 'Высота нижних шкафов',
  'Wall cabinet height': 'Высота настенных шкафов',
  'Min piece width': 'Мин. ширина изделия',
  'Max piece width': 'Макс. ширина изделия',
  'Min piece width {min} mm is more than the max, {max} mm.':
    'Мин. ширина изделия {min} мм больше максимальной, {max} мм.',
  'Number of pieces': 'Количество изделий',
  'Equal fronts': 'Одинаковые фасады',
  '{label} must be 1 or more.': '{label}: нужно 1 или больше.',
  'Open shelf bases': 'Нижние с открытыми полками',
  'Drawer bases': 'Нижние с ящиками',
  'Door bases': 'Нижние с дверцами',
  '{label} must be 0 or more.': '{label}: нужно 0 или больше.',
  '{n|# base carcass|# base carcasses}': '{n|# нижний корпус|# нижних корпуса|# нижних корпусов}',
  '{n} equal front widths': 'одинаковых по ширине фасадов: {n}',
  '{name} is {top} mm tall, {over} mm above the {h} mm height.':
    '«{name}» высотой {top} мм — на {over} мм выше высоты {h} мм.',
  '{summary}; wall row: {n} wall cabinets + top box':
    '{summary}; верхний ряд: навесных шкафов {n} + антресоль',
  '{summary}; wall row: {n} wall cabinets': '{summary}; верхний ряд: навесных шкафов {n}',
  'The {gap} mm over the tall cabinets is too small for a top box, so it is left open.':
    'Над пеналами {gap} мм — слишком мало для антресоли, это место оставлено открытым.',
  'With Equal fronts the insides are left to configure, so the "At least" bases do not apply.':
    'При одинаковых фасадах наполнение настраивается потом, поэтому нижние «Не меньше» не применяются.',
  'Wall cabinets {wh} mm high under a {h} mm height would reach {over} mm into the base row, and the room above it is only {room} mm, under the catalog minimum of {min} mm; raise the height or lower the base height to show a wall row.':
    'Навесные шкафы высотой {wh} мм при высоте {h} мм зайдут на {over} мм в нижний ряд, а места над ним всего {room} мм — меньше минимума каталога {min} мм; увеличьте высоту или уменьшите высоту нижних шкафов, чтобы показать верхний ряд.',
  'Wall cabinets shortened from {from} to {h} mm to fit the room above the base row (catalog minimum {min} mm).':
    'Навесные шкафы укорочены с {from} до {h} мм, чтобы поместиться над нижним рядом (минимум каталога {min} мм).',
  'No wall row fits these mixes with pieces {min}–{max} mm wide.':
    'Ни один верхний ряд не подходит к этим вариантам с изделиями шириной {min}–{max} мм.',
  'The wall ({w} mm) is narrower than the min piece width, {min} mm.':
    'Стена ({w} мм) уже мин. ширины изделия, {min} мм.',
  'These settings need more than {max} pieces; raise the min or max piece width, or lower the counts.':
    'Для этих настроек нужно больше {max} изделий; увеличьте мин. или макс. ширину изделия либо уменьшите количества.',
  'With {n} equal fronts each front is about {each} mm; no carcass of 1 to 4 fronts is between {min} and {max} mm with these settings.':
    'При {n} одинаковых фасадах каждый около {each} мм; при этих настройках нет корпуса на 1–4 фасада шириной от {min} до {max} мм.',
  'More than {max} ways fill this wall; only the first {max} were tried. Narrow the width range or set the counts to see the rest.':
    'Эту стену можно заполнить более чем {max} способами; проверены только первые {max}. Сузьте диапазон ширины или задайте количества, чтобы увидеть остальные.',
  'Every mix that fits has a problem in a piece (check the depth and heights).':
    'В каждом подходящем варианте у какого-то изделия есть проблема (проверьте глубину и высоты).',
  'No mix fills {w} mm with pieces {min}–{max} mm wide and these Refine settings.':
    'Ни один вариант не заполняет {w} мм изделиями шириной {min}–{max} мм при этих уточнениях.',
  'A material used by this frame does not exist in the design.':
    'Материал, который использует этот каркас, отсутствует в проекте.',
  '{w}×{h}×{d} mm is too small for {lw}×{ld} mm legs.':
    '{w}×{h}×{d} мм — слишком мало для ножек {lw}×{ld} мм.',
  'Legs cannot be set outside the top.': 'Ножки нельзя ставить за пределами столешницы.',
  'Rails {at} mm thick must be no thicker than the {leg} mm legs.':
    'Царги толщиной {at} мм должны быть не толще ножек {leg} мм.',
  'Rails {ah} mm high leave no room under the top.':
    'Царги высотой {ah} мм не оставляют места под столешницей.',
  'A slatted top rests on rails: give the rails under the top a height.':
    'Реечная столешница лежит на царгах: задайте высоту царг под ней.',
  '{n} back slats of {w} mm do not fit between the posts ({bw} mm); at most {max} fit.':
    '{n|# рейка|# рейки|# реек} спинки по {w} мм не помещаются между стойками ({bw} мм); помещается не больше {max}.',
  'A back needs the seat ({seat} mm) well below the top of the back ({h} mm).':
    'Для спинки сиденье ({seat} мм) должно быть заметно ниже верха спинки ({h} мм).',
  'A {len} mm backrest leaves too little seat on a {w} mm frame.':
    'Спинка {len} мм оставляет слишком мало сиденья на каркасе {w} мм.',
  'Stretchers at {h} mm clash with the rails under the top.':
    'Проножки на высоте {h} мм пересекаются с царгами под столешницей.',
  'A lower shelf at {h} mm does not fit under the top.':
    'Нижняя полка на высоте {h} мм не помещается под столешницей.',
  'The lower shelf sits between the legs: fix it with cleats or dowels (not listed).':
    'Нижняя полка стоит между ножками: закрепите её брусками или шкантами (не в списке).',
  'A {len} mm footrest hanging from {y} mm reaches the floor.':
    'Подставка для ног {len} мм, свисающая с высоты {y} мм, достаёт до пола.',
  'Arm rests run back to the back posts: give the frame a back.':
    'Подлокотники идут назад к задним стойкам: добавьте каркасу спинку.',
  'Arm rests at {top} mm are too close to the {seat} mm seat.':
    'Подлокотники на высоте {top} мм слишком близко к сиденью на {seat} мм.',
  'A {w} × {d} mm seat at {seat} mm is too small for a bought base.':
    'Сиденье {w} × {d} мм на высоте {seat} мм слишком мало для покупного основания.',
  'A back needs room above the seat ({seat} mm) below the top ({h} mm).':
    'Спинке нужно место над сиденьем ({seat} мм) ниже верха ({h} мм).',
  'Seat and back boards on a bought base: the base, gas lift, mechanism and back support are bought and not drawn.':
    'Щиты сиденья и спинки на покупном основании: основание, газлифт, механизм и опора спинки покупные и не рисуются.',
  'Bed settings are missing.': 'Нет настроек кровати.',
  'A {mw}×{ml} mm mattress is not a size this bed can take.':
    'Матрас {mw}×{ml} мм не подходит по размеру для этой кровати.',
  'Side rails need at least {h} mm of height to carry ledgers and slats.':
    'Боковым царгам нужно не меньше {h} мм высоты, чтобы нести опорные бруски и ламели.',
  'Deck at {deck} mm leaves no room under the side rails.':
    'Ложе на высоте {deck} мм не оставляет места под боковыми царгами.',
  'The side panel must reach at least the top of the rails ({top} mm).':
    'Боковая панель должна доходить хотя бы до верха царг ({top} мм).',
  'Guard rails {h} mm above the top deck are too low to add over the side rails.':
    'Бортики {h} мм над верхним ложем слишком низкие, чтобы ставить их поверх боковых царг.',
  'A material used by this corner cabinet does not exist in the design.':
    'Материал, который использует этот угловой шкаф, отсутствует в проекте.',
  'A diagonal corner holds shelves only; set its inside to shelves.':
    'В диагональном угловом шкафу могут быть только полки; задайте наполнение «полки».',
  'The diagonal needs the width ({w} mm) at least 300 mm more than the depth ({d} mm).':
    'Для диагонального шкафа ширина ({w} мм) должна быть минимум на 300 мм больше глубины ({d} мм).',
  'A {w} × {h} × {d} mm diagonal corner is too small for {t} mm panels.':
    'Диагональный угловой шкаф {w} × {h} × {d} мм слишком мал для плит толщиной {t} мм.',
  'A diagonal corner takes one door or a pair.':
    'В диагональный угловой шкаф ставится одна дверца или пара.',
  'A diagonal corner has no straight sides for shelf pins; make the shelves fixed.':
    'У диагонального углового шкафа нет прямых боковин для полкодержателей; сделайте полки неподвижными.',
  'The side-wall wing has no side at the corner, so its shelves cannot rest on pins; make them fixed.':
    'У крыла у боковой стены нет боковины в углу, поэтому его полки не могут лежать на полкодержателях; сделайте их неподвижными.',
  'Blind section {blind} mm and usable section {usable} mm must each be at least {min} mm.':
    'Глухая часть {blind} мм и рабочая часть {usable} мм должны быть каждая не меньше {min} мм.',
  "Blind section is {blind} mm; about the neighbouring cabinet's depth + 50 mm ({d} mm) keeps its door and handle clear of this door.":
    'Глухая часть {blind} мм; примерно глубина соседнего шкафа + 50 мм ({d} мм) не даёт его дверце и ручке задевать эту дверцу.',
  'Each wing must reach at least {min} mm past the corner.':
    'Каждое крыло должно выходить за угол не меньше чем на {min} мм.',
  'the back wall': 'задней стене',
  'wall {n}': 'стене {n}',
  'Won’t snap to {target}: {why}.': 'Не привязывается к {target}: {why}.',
  'depth {a} vs {b}': 'глубина {a} и {b}',
  'height {a} vs {b}': 'высота {a} и {b}',
  'Joins {name}': 'Примыкает к «{name}»',
  'Against {wall}': 'К {wall}',
  'Into the corner of walls {a} and {b}': 'В угол стен {a} и {b}',
  'Centre to centre with {name}': 'Центр к центру с «{name}»',
  'Nothing to snap to within {range} mm.': 'В пределах {range} мм не к чему привязаться.',
  'To wall': 'К стене',
  'Slide back until it touches the wall or a piece behind it':
    'Сдвинуть назад до стены или изделия позади',
  'To left piece': 'К левому изделию',
  'Slide left until it touches the first piece or wall':
    'Сдвинуть влево до первого изделия или стены',
  'To right piece': 'К правому изделию',
  'Slide right until it touches the first piece or wall':
    'Сдвинуть вправо до первого изделия или стены',
  'Into corner': 'В угол',
  'Back to the wall, then sideways to the nearer side':
    'Назад к стене, затем вбок к ближней стороне',
  Centre: 'По центру',
  'Centre it between what is on its left and right':
    'Поставить по центру между тем, что слева и справа',
  'To ceiling': 'К потолку',
  'Raise it until its top touches the ceiling': 'Поднять, пока верх не коснётся потолка',
  Down: 'Вниз',
  'Lower it onto the piece under it or the floor': 'Опустить на изделие под ним или на пол',
  'Align top ←': 'Выровнять верх ←',
  'Match the top of the piece on its left': 'По верху изделия слева',
  'Align top →': 'Выровнять верх →',
  'Match the top of the piece on its right': 'По верху изделия справа',
  'Align front ←': 'Выровнять фасад ←',
  'Match the front of the piece on its left': 'По фасаду изделия слева',
  'Align front →': 'Выровнять фасад →',
  'Match the front of the piece on its right': 'По фасаду изделия справа',
  'on its left': 'слева',
  'on its right': 'справа',
  'behind it': 'позади',
  'the end of {name}': 'краю «{name}»',
  'Sits on another piece and follows it back.':
    'Стоит на другом изделии и движется назад вместе с ним.',
  'Sits on another piece and follows it that way.':
    'Стоит на другом изделии и движется в эту сторону вместе с ним.',
  'Nothing {where}.': 'Ничего нет {where}.',
  'Already touching {what}.': 'Уже вплотную к {what}.',
  'It would go below the floor.': 'Изделие ушло бы ниже пола.',
  'Already at that height.': 'Уже на этой высоте.',
  'Stands on the floor; its height is fixed.': 'Стоит на полу; его высота фиксирована.',
  'It would go into the piece under it.': 'Изделие вошло бы в изделие под ним.',
  'Turned freely; only To ceiling and Down work.':
    'Повёрнуто произвольно; работают только «К потолку» и «Вниз».',
  'Draw the room first.': 'Сначала нарисуйте комнату.',
  'Already in the corner, or no corner to slide into.': 'Уже в углу, или нет угла, куда сдвинуть.',
  'Nothing on its right to centre between.': 'Справа нет ничего, относительно чего центрировать.',
  'Nothing on its left to centre between.': 'Слева нет ничего, относительно чего центрировать.',
  'Already centred.': 'Уже по центру.',
  '{n} mm taller than the room.': 'На {n} мм выше комнаты.',
  'Already at the ceiling.': 'Уже у потолка.',
  'Already on the floor.': 'Уже на полу.',
  'Already sits on the piece under it.': 'Уже стоит на изделии под ним.',
  'No piece on its left.': 'Слева нет изделия.',
  'No piece on its right.': 'Справа нет изделия.',
  'Sits on another piece; its back stays in line with it.':
    'Стоит на другом изделии; его задняя сторона остаётся на одной линии с ним.',
  'Fronts already in line.': 'Фасады уже на одной линии.',
  'No piece selected.': 'Изделие не выбрано.',
  '{name} stands on the floor; the selected pieces move up and down together.':
    '«{name}» стоит на полу; выбранные изделия поднимаются и опускаются вместе.',
  '{name} would go below the floor; the selected pieces move together.':
    '«{name}» ушло бы ниже пола; выбранные изделия перемещаются вместе.',
  '{name} would go into the piece under it; the selected pieces move together.':
    '«{name}» вошло бы в изделие под ним; выбранные изделия перемещаются вместе.',
  '{name} already sits on the floor or on a piece; the selected pieces move down together.':
    '«{name}» уже стоит на полу или на изделии; выбранные изделия опускаются вместе.',
  'Nothing to mirror in this piece': 'В этом изделии нечего отражать',
  '{name} is in a group; turn the group with Turn ↺ or Turn ↻, or ungroup it to turn it alone.':
    '{name} входит в группу; поворачивайте группу кнопками «Повернуть ↺» или «Повернуть ↻» либо разгруппируйте, чтобы повернуть отдельно.',
  'Rotation must be whole degrees from 0 to 359.':
    'Поворот должен быть целым числом градусов от 0 до 359.',
  'Mirror the run refused: {why}': 'Отражение линии отклонено: {why}',
  '{a} and {b} stand side by side with different depths ({reason} mm); {text}.':
    '«{a}» и «{b}» стоят рядом с разной глубиной ({reason} мм); {text}.',
  '{a} and {b} are under one worktop with different heights ({reason} mm); {text}.':
    '«{a}» и «{b}» под одной столешницей с разной высотой ({reason} мм); {text}.',
  '{reason}; {text}': '{reason}; {text}',
  '{reason}; {text}.': '{reason}; {text}.',
  'floor unit': 'напольный модуль',
  'wall unit': 'навесной модуль',
  'piece placed on another piece': 'изделие, стоящее на другом изделии',
  side: 'бок',
  back: 'задняя сторона',
  front: 'фасад',
  '{what} {a} vs {b}': '{what} {a} и {b}',
  'a {a} cannot join a {b}; only sides join':
    'нельзя соединить: {a} и {b}; примыкают только боками',
  'a {a} cannot join a {b}': 'нельзя соединить {a} и {b}',
  'only the back of a piece goes against a wall (this is its {face}); a side goes against a wall only in a corner':
    'к стене ставится только задняя сторона изделия (а это его {face}); бок ставится к стене только в углу',
  depth: 'глубина',
  height: 'высота',
  '{a} ({fa}: {ra}) and {b} ({fb}: {rb}) share no room':
    'у «{a}» ({fa}: {ra}) и «{b}» ({fb}: {rb}) нет общей комнаты',
  'to the right': 'вправо',
  'to the left': 'влево',
  'away from the back wall': 'от задней стены',
  'towards the back wall': 'к задней стене',
  'Move {name} {mm} mm {side}': 'Сдвинуть «{name}» на {mm} мм {side}',
  'Hang {name} {mm} mm higher': 'Повесить «{name}» на {mm} мм выше',
  'Hang {name} {mm} mm lower': 'Повесить «{name}» на {mm} мм ниже',
  // ADR-204: match-the-neighbour repairs.
  'Make {name} {mm} mm deep like {other}': 'Сделать «{name}» глубиной {mm} мм, как «{other}»',
  'Make {name} {mm} mm high like {other}': 'Сделать «{name}» высотой {mm} мм, как «{other}»',
  // G-436: the reverse-the-hinge repair.
  'Reverse the hinge of {name}': 'Перевесить дверь «{name}» на другую сторону',
  'The size follows a project variable; change the variable instead.':
    'Размер следует переменной проекта; измените переменную.',

  'Move {name} {mm} mm {side} and add a {mm} mm filler':
    'Сдвинуть «{name}» на {mm} мм {side} и добавить доборную планку {mm} мм',
  '{mm} mm {side}': 'на {mm} мм {side}',
  'Move {name} {moves}, inside the room': 'Сдвинуть «{name}» {moves}, внутрь комнаты',
  '{a} and {b}': '{a} и {b}',
  'Carcass joint': 'Соединение корпуса',
  'Joint fixings': 'Крепёж соединений',
  'each place two carcass boards meet: sides, top, bottom, dividers, fixed shelves, rails':
    'каждое место встречи двух плит корпуса: боковины, крышка, дно, перегородки, неподвижные полки, царги',
  'Shelf pin': 'Полкодержатель',
  'Shelf pins': 'Полкодержатели',
  'the shelf pins and supports in the hardware schedule':
    'полкодержатели и опоры из списка фурнитуры',
  'Back fixing': 'Крепление задней стенки',
  'Back fixings': 'Крепёж задних стенок',
  'each back panel, fixed round its perimeter': 'каждая задняя стенка, крепится по периметру',
  'Hanging point': 'Точка подвеса',
  'Hanging point fixings': 'Крепёж точек подвеса',
  'each hanging bracket of a wall-hung piece': 'каждый навес подвесного изделия',
  'Worktop fixing': 'Крепление столешницы',
  'Worktop fixings': 'Крепёж столешниц',
  'each worktop, run or desk top': 'каждая столешница, общая или письменного стола',
  Foot: 'Опора',
  Feet: 'Опоры',
  'each piece standing on a plinth': 'каждое изделие, стоящее на цоколе',
  '{n|# joint|# joints}': '{n|# соединение|# соединения|# соединений}',
  '{n|# pin|# pins}': '{n|# полкодержатель|# полкодержателя|# полкодержателей}',
  '{n|# back|# backs}': '{n|# задняя стенка|# задние стенки|# задних стенок}',
  '{n|# bracket|# brackets}': '{n|# навес|# навеса|# навесов}',
  '{n|# worktop|# worktops}': '{n|# столешница|# столешницы|# столешниц}',
  '{n|# piece on a plinth|# pieces on a plinth}':
    '{n|# изделие на цоколе|# изделия на цоколе|# изделий на цоколе}',
  'Guidance: counted from the model': 'Ориентир: подсчитано по модели',
  ', {m} m of back edge': ', {m} м кромки задних стенок',
  ', {m} m of worktop': ', {m} м столешницы',
  '{line}: {count} — choose your fastener': '{line}: {count} — выберите свой крепёж',
  '{guidance} ({how}{len}). Name yours under Settings › Fasteners.':
    '{guidance} ({how}{len}). Укажите свой в разделе «Настройки › Крепёж».',
  'Draco compression': 'сжатие Draco',
  'meshopt compression': 'сжатие meshopt',
  'Basis Universal textures': 'текстуры Basis Universal',
  '{file} is empty.': 'Файл {file} пуст.',
  '{file} is {size}; the limit is {limit}.': 'Файл {file} весит {size}; предел — {limit}.',
  '{file} is not a glTF 2.0 file.': 'Файл {file} не является файлом glTF 2.0.',
  '{file} could not be read as a 3D model.': 'Файл {file} не удалось прочитать как 3D-модель.',
  '{file} is cut short.': 'Файл {file} обрезан.',
  '{file} is not a .glb or .gltf file.': 'Файл {file} не является файлом .glb или .gltf.',
  '{file} uses files outside it ({list}); export it as one .glb or a .gltf with embedded data.':
    'Файл {file} ссылается на внешние файлы ({list}); экспортируйте его одним .glb или .gltf со встроенными данными.',
  '{file} has a buffer with no data; export it as one .glb file.':
    'В файле {file} есть буфер без данных; экспортируйте его одним файлом .glb.',
  '{file} uses {what}, which this app cannot read; export it without.':
    'Файл {file} использует {what}, которое это приложение не читает; экспортируйте без него.',
  '{file} declares more data than a model within the limits needs.':
    'Файл {file} объявляет больше данных, чем нужно модели в пределах лимитов.',
  '{file} has {n} triangles; the limit is {limit}.':
    'В файле {file} {n} треугольников; предел — {limit}.',
  '{file} has no shapes to show.': 'В файле {file} нет фигур для показа.',
  'Invalid 3D models': 'Неверные 3D-модели',
  'Invalid 3D model item': 'Неверный элемент 3D-модели',
  '{a} (3D model) and {b} overlap in the room.':
    '«{a}» (3D-модель) и «{b}» пересекаются в комнате.',
  '{a} and {b} (3D models) overlap in the room.':
    '«{a}» и «{b}» (3D-модели) пересекаются в комнате.',
  'unknown manufacturer': 'неизвестный производитель',
  'unknown type': 'неизвестный тип',
  'invalid decor link': 'неверная ссылка на декор',
  Melamine: 'Меламин',
  Veneer: 'Шпон',
  'not a band spec': 'не описание кромки',
  'unknown band type': 'неизвестный тип кромки',
  'band thickness must be 0.1 to 10 mm, in tenths':
    'толщина кромки должна быть от 0,1 до 10 мм, в десятых долях',
  'band width must be whole mm from 1 to 100':
    'ширина кромки должна быть целым числом мм от 1 до 100',
  'band code must be text up to 60 characters': 'код кромки должен быть текстом до 60 символов',
  'band allowance must be whole mm from 0 to 100':
    'припуск кромки должен быть целым числом мм от 0 до 100',
  'band tolerances and overhang must be 0.1 to 10 mm, in tenths':
    'допуски и свес кромки должны быть от 0,1 до 10 мм, в десятых долях',
  'edgebander settings must be text up to 200 characters':
    'настройки кромкооблицовочного станка должны быть текстом до 200 символов',
  'The file is empty.': 'Файл пуст.',
  'The first row must name the columns {cols}; missing: {missing}.':
    'В первой строке должны быть названия столбцов {cols}; не хватает: {missing}.',
  'no manufacturer': 'нет производителя',
  'no code': 'нет кода',
  'no name': 'нет названия',
  'thickness "{v}" is not whole mm from 1 to 200': 'толщина «{v}» — не целое число мм от 1 до 200',
  'color "{v}" is not #rrggbb': 'цвет «{v}» не в формате #rrggbb',
  'Row {row}: {why}.': 'Строка {row}: {why}.',
  'Row {row}: {maker} {code} {mm} mm is listed twice; the first is kept.':
    'Строка {row}: {maker} {code} {mm} мм указан дважды; оставлен первый.',
  'The file has a header row but no decors.': 'В файле есть строка заголовков, но нет декоров.',
  'thickness "{v}" is not mm from 0.1 to 10 with one decimal':
    'толщина «{v}» — не мм от 0,1 до 10 с одним знаком после запятой',
  'width "{v}" is not whole mm from 1 to {max}': 'ширина «{v}» — не целое число мм от 1 до {max}',
  'The file has a header row but no bands.': 'В файле есть строка заголовков, но нет кромок.',
  '{name} stands on the floor; Top and Bottom move wall units and stacked pieces.':
    '«{name}» стоит на полу; «Верх» и «Низ» двигают навесные модули и изделия, стоящие на других.',
  'Already in line.': 'Уже выровнены.',
  '{name} stands along another wall.': '«{name}» стоит вдоль другой стены.',
  '{name} would go below the floor.': '«{name}» ушло бы ниже пола.',
  '{name} would sink into the piece under it.': '«{name}» вошло бы в изделие под ним.',
  '{names} are in the same group as {ref}; ungroup to align them.':
    '{names} в одной группе с «{ref}»; разгруппируйте, чтобы выровнять их.',
  '{names} is in the same group as {ref}; ungroup to align it.':
    '«{names}» в одной группе с «{ref}»; разгруппируйте, чтобы выровнять его.',
  'Distribute needs three or more pieces or groups; the pieces of a group move together, so ungroup them to space them.':
    'Для распределения нужно три или больше изделий или групп; изделия группы двигаются вместе, поэтому разгруппируйте их, чтобы расставить.',
  'Not moved: {list}': 'Не сдвинуто: {list}',
  'Shelf span {span} mm is long for {t} mm {name} and may sag (typical limit {limit} mm — confirm for your board and load).':
    'Пролёт полки {span} мм велик для «{name}» {t} мм, полка может прогнуться (типичный предел {limit} мм — уточните для своей плиты и нагрузки).',
  'Door {w} mm wide; over ~{max} mm (typical) consider two doors.':
    'Дверца шириной {w} мм; при ширине больше ~{max} мм (типично) лучше две дверцы.',
  'Opening depth {depth} mm; hangers usually need about {need} mm (typical).':
    'Глубина проёма {depth} мм; вешалкам обычно нужно около {need} мм (типично).',
  'Assembled lying down, the piece needs {diag} mm to stand up, but the room is {room} mm high. Build it in place or split it.':
    'Чтобы поднять изделие, собранное лёжа, нужно {diag} мм, а высота комнаты {room} мм. Соберите его на месте или разделите.',
  "Choose the {what} from the maker's datasheet and check its fitting sizes against this piece.":
    'Выберите по техпаспорту производителя: {what} — и сверьте установочные размеры с этим изделием.',
  'Slat gap {gap} mm; mattress and seat makers usually ask for 70 mm or less (check yours).':
    'Зазор между ламелями {gap} мм; производители матрасов и сидений обычно требуют 70 мм или меньше (проверьте свои).',
  'Bunk beds are covered by safety standards (EN 747 and others). Mobila does not check guard rails, openings or ladder against them; this is not a compliance check.':
    'Двухъярусные кровати подпадают под стандарты безопасности (EN 747 и другие). Mobila не проверяет по ним бортики, проёмы и лестницу; это не проверка соответствия.',
  'Cots and cradles are covered by safety standards (EN 716 and others). Mobila does not check bar spacing or side height; this is not a compliance check.':
    'Детские кроватки и колыбели подпадают под стандарты безопасности (EN 716 и другие). Mobila не проверяет шаг прутьев и высоту бортов; это не проверка соответствия.',
  'Rails span {span} mm between legs; long tables usually get a centre leg or rail (typical).':
    'Царги перекрывают {span} мм между ножками; длинным столам обычно добавляют среднюю ножку или царгу (типично).',
  'Screws, dowels and cams are counted only as joints, as guidance; the fastener is yours (Settings › Fasteners). Glue is not counted.':
    'Шурупы, шканты и эксцентрики считаются только как соединения, для ориентира; крепёж выбираете вы («Настройки › Крепёж»). Клей не считается.',
  'for {boards}, with the trim allowance per edge': 'для {boards}, с припуском на торец',
  'for {boards}': 'для {boards}',
  'Edge band for {name}': 'Кромка для «{name}»',
  'name the band (type, thickness, width) on the board before buying':
    'перед покупкой укажите кромку (тип, толщину, ширину) у плиты',
  'solid stock, {n|# part|# parts}': 'массив, деталей: {n}',
  '{t} mm, sheet {l} × {w}, {m2} m² of parts': '{t} мм, лист {l} × {w}, деталей на {m2} м²',
  '{t} mm, {m2} m² of parts': '{t} мм, деталей на {m2} м²',
  'choose the product before buying': 'выберите изделие перед покупкой',
  'Safety check (yours)': 'Проверка безопасности (за вами)',
  'Anti-tip fixing': 'Крепление от опрокидывания',
  'Hardware from a datasheet': 'Фурнитура по техпаспорту',
  'Sink (your choice)': 'Мойка (на ваш выбор)',
  'Worktop joint fixings (your choice)': 'Крепёж стыка столешниц (на ваш выбор)',
  'mitred joint between {a} and {b}': 'стык под 45° между {a} и {b}',
  'butt joint between {a} and {b}': 'стык встык между {a} и {b}',
  'cut-out {w} × {d} mm in the worktop over {over}': 'вырез {w} × {d} мм в столешнице над «{over}»',
  '{w} × {h} × {d} mm, {material} (counted under Boards)':
    '{w} × {h} × {d} мм, {material} (учтено в разделе «Плиты»)',
  'stands on / hangs': 'стоит / висит',
  'hanging height': 'высота навеса',
  'body board': 'плита корпуса',
  'front board': 'плита фасадов',
  'back board': 'плита задней стенки',
  'top joint': 'соединение крышки',
  'top kind': 'тип крышки',
  'bottom joint': 'соединение дна',
  'back inset': 'утопление задней стенки',
  'plinth height': 'высота цоколя',
  'plinth setback': 'отступ цоколя',
  'front gap': 'зазор фасадов',
  'front style': 'тип фасада',
  'shelf setback': 'отступ полок',
  'drawer settings': 'настройки ящиков',
  'rail depth': 'глубина планок',
  'top layers': 'слои крышки',
  'shelf clearance': 'зазор полок',
  'pin row setback': 'отступ ряда полкодержателей',
  'Only two cabinets can be merged (not corners, desks, frames, panels or panel sets).':
    'Объединить можно только два шкафа (не угловые, не столы, не каркасы, не щиты и не наборы щитов).',
  'They are turned differently.': 'Они повёрнуты по-разному.',
  'Their boards or edge bands per part type differ.':
    'У них разные плиты или кромки по типам деталей.',
  'A board or edge band chosen for one part of the outer box cannot be kept; reset it first.':
    'Плиту или кромку, выбранную для отдельной детали внешнего корпуса, сохранить нельзя; сначала сбросьте её.',
  'Different products are chosen for the same hardware.':
    'Для одной и той же фурнитуры выбраны разные товары.',
  'Their variables or bound sizes differ; remove the bindings first.':
    'У них разные переменные или привязанные размеры; сначала удалите привязки.',
  'Their clearance settings differ.': 'У них разные настройки свободного пространства.',
  'They are in different groups; ungroup one first.':
    'Они в разных группах; сначала разгруппируйте одну.',
  'Their assembly steps differ; make them the same first.':
    'У них разные шаги сборки; сначала сделайте их одинаковыми.',
  'One of them is a kit; unlock all its edits first.':
    'Одно из них — комплект; сначала снимите блокировку правок.',
  'One keeps its own handles and the other follows the run handles.':
    'У одного свои ручки, а другой использует ручки ряда.',
  'A sink or hob cut-out cannot keep its place on the merged piece.':
    'Вырез под мойку или варочную панель не может сохранить своё место на объединённом изделии.',
  'One of them is turned at an angle.': 'Один из них повёрнут под углом.',
  'The numbers of copies differ ({a} and {b}).': 'Число копий разное ({a} и {b}).',
  'They are placed differently (floor, wall or on another piece).':
    'Они размещены по-разному (пол, стена или на другом изделии).',
  'Different {list}; make them the same first.':
    'Различаются: {list}; сначала сделайте их одинаковыми.',
  'Something sticks out at the sides (the outside width is not the cabinet width).':
    'Что-то выступает по бокам (внешняя ширина не равна ширине шкафа).',
  'Their bottoms or backs do not line up.': 'Их низ или задняя сторона не на одной линии.',
  'Boards with the same name but different settings: {list}.':
    'Плиты с одинаковым названием, но разными настройками: {list}.',
  'Their check settings differ.': 'У них разные настройки проверок.',
  'The two pieces do not touch side by side.': 'Эти два изделия не стоят вплотную рядом.',
  'Only two cabinets can be merged.': 'Объединить можно только два шкафа.',
  'Together their hardware-to-choose notes are longer than {max} characters; shorten or clear one first.':
    'Вместе их заметки о фурнитуре на выбор длиннее {max} символов; сначала сократите или очистите одну из них.',
  '{name} {a} → {b} mm wide': '«{name}»: ширина {a} → {b} мм',
  '{name} added': 'Добавлено: {name}',
  '{name} removed': 'Удалено: {name}',
  '{n|# problem|# problems}: {first}': '{n|# проблема|# проблемы|# проблем}: {first}',
  'Replaced.': 'Заменено.',
  '{name} is not a PNG, JPEG or WebP picture.': '{name} — не картинка PNG, JPEG или WebP.',
  'This file': 'Этот файл',
  '{name} has too many pixels; the limit is {n} million.':
    '{name}: слишком много пикселей; предел — {n} млн.',
  '{name} is empty.': '{name}: файл пуст.',
  '{name} is larger than {mb} MB.': '{name} больше {mb} МБ.',
  'picture must be an object': 'картинка должна быть объектом',
  'picture id missing': 'нет id картинки',
  'picture name missing': 'нет названия картинки',
  'picture size must be whole mm from 1 to {max}':
    'размер картинки должен быть целым числом мм от 1 до {max}',
  'picture turn must be true or false': 'поворот картинки должен быть true или false',
  'picture type must be PNG, JPEG or WebP': 'тип картинки должен быть PNG, JPEG или WebP',
  'picture {k} must be 1 to {max} px': 'картинка: {k} должно быть от 1 до {max} пикс.',
  'picture data must be base64': 'данные картинки должны быть в base64',
  'Carcass board': 'Плита корпуса',
  'Front board': 'Плита фасадов',
  'Back board': 'Плита задней стенки',
  Handle: 'Ручка',
  'Front overlay': 'Накладка фасада',
  'Plinth height': 'Высота цоколя',
  '{name} {t} mm': '{name} {t} мм',
  'Push-to-open handle': 'Открывание нажатием',
  '{v} mm': '{v} мм',
  '{name} would be {v} mm {what}; it takes {min}–{max} mm.':
    '«{name}»: {what} {v} мм, а допускается {min}–{max} мм.',
  "The group's {what} must be a whole number of mm above 0.":
    'Значение «{what}» группы должно быть целым числом мм больше 0.',
  'No piece in the group can change its {what}.':
    'Ни одно изделие группы не может изменить параметр «{what}».',
  'Width needs the pieces side by side in columns: each piece covers the same span along the wall as the pieces over or under it, or none of it.':
    'Для ширины изделия должны стоять рядом колонками: каждое занимает вдоль стены тот же отрезок, что и изделия над или под ним, или совсем другой.',
  'No piece in the group can change its width.': 'Ни одно изделие группы не может изменить ширину.',
  '{name} is locked — unlock it to resize its group.':
    '«{name}» закреплено — открепите его, чтобы изменить размер группы.',
  'Chair space': 'Место для стула',
  'Installation space': 'Место для установки',
  'Service zone ({side})': 'Сервисная зона ({side})',
  left: 'слева',
  right: 'справа',
  '{name} needs {free} mm free above it to be tipped up from lying on its back (its diagonal is {diag} mm, its height {h} mm)':
    '«{name}» нужно {free} мм свободного места сверху, чтобы поднять его из положения на спине (диагональ {diag} мм, высота {h} мм)',
  '{zone} of {name} ({need} mm)': '{zone} «{name}» ({need} мм)',
  '{what}: {hit} is in the way.': '{what}: мешает «{hit}».',
  '{what}: it runs into a wall.': '{what}: упирается в стену.',
  "{name} is assembled lying down but cannot be stood up: it needs {need} mm of height (its diagonal), {over} mm more than the room's {room} mm. Assemble it standing or make it lower.":
    '«{name}» собирается лёжа, но его нельзя поднять: нужно {need} мм высоты (его диагональ), на {over} мм больше высоты комнаты {room} мм. Собирайте его стоя или сделайте ниже.',
  "{name} cannot be tipped up from lying on its back: it needs {need} mm of height (its diagonal), {over} mm more than the room's {room} mm. Assemble it standing up in place.":
    '«{name}» нельзя поднять из положения на спине: нужно {need} мм высоты (его диагональ), на {over} мм больше высоты комнаты {room} мм. Собирайте его стоя на месте.',
  'Invalid price': 'Неверная цена',
  'Missing price id': 'Нет id цены',
  'Invalid currency': 'Неверная валюта',
  'Row {row}: no currency name.': 'Строка {row}: нет названия валюты.',
  'Row {row}: kind must be board, band, hardware or currency.':
    'Строка {row}: kind должен быть board, band, hardware или currency.',
  'Row {row}: {id} is not a price.': 'Строка {row}: {id} — не цена.',
  'price is not a number': 'цена — не число',
  'A part with its own board no longer exists (the piece changed); the board choice is not used. Clear it under Material → Part.':
    'Деталь со своей плитой больше не существует (изделие изменилось); выбор плиты не используется. Сбросьте его в окне «Материал» → «Деталь».',
  '{n} parts with their own board no longer exist (the piece changed); the board choice is not used. Clear it under Material → Part.':
    'Детали со своей плитой ({n} шт.) больше не существуют (изделие изменилось); выбор плиты не используется. Сбросьте его в окне «Материал» → «Деталь».',
  '{part} has a non-integer dimension.': '«{part}»: размер не целый.',
  '{part} has no size ({l}×{w} mm).': '«{part}»: нет размера ({l}×{w} мм).',
  '{n|# part does|# parts do} not fit a {l} × {w} mm sheet of {board} with {trim} mm trim (largest: {part}, {pl} × {pw} mm). Choose a larger sheet, or make {many|the part|each part} from two.':
    '{n|# деталь не помещается|# детали не помещаются|# деталей не помещаются} на лист {l} × {w} мм «{board}» с обрезкой {trim} мм (самая большая: {part}, {pl} × {pw} мм). Выберите лист больше или сделайте {many|деталь|каждую такую деталь|каждую такую деталь} из двух.',
  '{part} is only {w} mm wide.': '«{part}» шириной всего {w} мм.',
  '{part} thickness {t} mm does not match {board}.':
    '«{part}»: толщина {t} мм не совпадает с «{board}».',
  '{a} and {b} occupy the same space.': '«{a}» и «{b}» занимают одно и то же место.',
  '{part} sticks out of the {w}×{h}×{d} mm cabinet.':
    '«{part}» выступает за пределы шкафа {w}×{h}×{d} мм.',
  'Edge band {band} on {board} is narrower than the {t} mm board.':
    'Кромка {band} на «{board}» уже плиты {t} мм.',
  '{board} is labelled kitchen worktop but is used for {part} (guidance).':
    '«{board}» отмечена как кухонная столешница, но используется для детали «{part}» (ориентир).',
  '{board} is labelled kitchen worktop but is used for {n} parts that are not worktops (guidance).':
    '«{board}» отмечена как кухонная столешница, но используется для деталей, которые не столешницы: {n} (ориентир).',
  '{name} has no fronts or carcass': 'у «{name}» нет фасадов или корпуса',
  'A material used by this desk does not exist in the design.':
    'Материал, который использует этот стол, отсутствует в проекте.',
  'Desk {w}×{d}×{h} mm is too small.': 'Стол {w}×{d}×{h} мм слишком мал.',
  'Front overhang cannot be negative.': 'Свес спереди не может быть отрицательным.',
  'Supports leave no space between them.': 'Опоры не оставляют места между собой.',
  'Knee space is only {knee} mm wide; you cannot sit at it.':
    'Место для ног шириной всего {knee} мм; за таким столом не сесть.',
  'Knee space is {knee} mm wide; about 600 mm or more is usual.':
    'Место для ног шириной {knee} мм; обычно около 600 мм или больше.',
  'Drawer fronts stick out {out} mm past the worktop edge; set the overhang to at least {min} mm.':
    'Фасады ящиков выступают на {out} мм за край столешницы; задайте свес не меньше {min} мм.',
  'Clear height under the worktop is {h} mm.': 'Свободная высота под столешницей {h} мм.',
  'Modesty panel height must be between 1 mm and the clear height.':
    'Высота царги-экрана должна быть от 1 мм до свободной высоты.',
  'Modesty panel setback is outside the desk depth.':
    'Отступ царги-экрана выходит за глубину стола.',
  'This panel set has no panels.': 'В этом наборе щитов нет щитов.',
  '{name} uses a board that does not exist in the design.':
    '«{name}» использует плиту, которой нет в проекте.',
  'A screwed joint names a panel that is missing or not placed.':
    'Винтовое соединение ссылается на щит, которого нет или который не размещён.',
  '{n} parts have no known place and are shown in a pile beside the assembly. Edge banding is not set.':
    'У деталей ({n} шт.) нет известного места, они показаны стопкой рядом со сборкой. Кромка не задана.',
  'Loose panels, shown in one pile: how they go together is not in the design. Edge banding is not set.':
    'Отдельные щиты, показаны одной стопкой: как они собираются, в проекте не указано. Кромка не задана.',
  'Screwed joints: choose the screw type, length and number for the board (guidance, not listed).':
    'Винтовые соединения: подберите тип, длину и количество шурупов для плиты (ориентир, не в списке).',
  'The board for this panel does not exist in the design.': 'Плиты для этого щита нет в проекте.',
  'Panel {w}×{h} mm is too small.': 'Щит {w}×{h} мм слишком мал.',
  '{s} mm handle does not fit on the {w} mm front.': 'Ручка {s} мм не помещается на фасаде {w} мм.',
  'Vertical dividers': 'Вертикальные перегородки',
  'Horizontal dividers': 'Горизонтальные перегородки',
  Doors: 'Дверцы',
  'Along each wall': 'Вдоль каждой стены',
  'Back wing': 'Заднее крыло',
  'Size locked — unlock to change': 'Размер закреплён — открепите, чтобы изменить',
  '{name} has its size locked — unlock its size to change it.':
    'У «{name}» закреплён размер — открепите размер, чтобы изменить его.',
  'When opened': 'При открытии',
  'Saved by you': 'Сохранено вами',
  'Before a restore': 'Перед восстановлением',
  'Version must be an object': 'Версия должна быть объектом',
  'Missing version id': 'Нет id версии',
  'Missing project id': 'Нет id проекта',
  'Missing saved time': 'Нет времени сохранения',
  'Unknown version kind': 'Неизвестный вид версии',
  'The version belongs to another project': 'Версия относится к другому проекту',
  '{name} has no fronts': 'у «{name}» нет фасадов',
  '{name} has no carcass': 'у «{name}» нет корпуса',
  'From floor {h} mm': 'От пола {h} мм',
  '{name} is not hung on the wall; only wall units change height here.':
    '«{name}» не висит на стене; здесь меняют высоту только навесные модули.',
  '{name} would go below the floor ({h} mm); it stays at {at} mm.':
    '«{name}» ушло бы ниже пола ({h} мм); остаётся на {at} мм.',
  '{edit} — the new piece has no such setting': '{edit} — у нового изделия нет такой настройки',
  '{edit} — it does not fit the new piece': '{edit} — не подходит новому изделию',
  'Kept: {list}.': 'Сохранено: {list}.',
  'Not kept: {list}.': 'Не сохранено: {list}.',
  'Mirror refused: {why}': 'Отражение отклонено: {why}',
  '{n|# piece has|# pieces have} a newer template':
    '{n|У # изделия|У # изделий|У # изделий} есть более новый шаблон',
  'From left {x} · From floor {y} · W {w} × H {h} mm':
    'От левого края {x} · От пола {y} · Ш {w} × В {h} мм',
  '{name} would go below the floor ({y} mm); the pieces of its group move together.':
    '«{name}» ушло бы ниже пола ({y} мм); изделия его группы двигаются вместе.',
  '{name} stands on the floor; the pieces of its group move up and down together.':
    '«{name}» стоит на полу; изделия его группы двигаются вверх и вниз вместе.',
  '{name} cannot move with its group; ungroup it to move it alone.':
    '«{name}» не может двигаться со своей группой; разгруппируйте, чтобы двигать его отдельно.',
  '{part}: tilt must be a whole number of degrees from 1 to {max}.':
    '«{part}»: наклон должен быть целым числом градусов от 1 до {max}.',
  '{part}: tilt pivot must be whole millimetres.':
    '«{part}»: ось наклона должна быть в целых миллиметрах.',
  '{part}: a profile needs at least 3 points.': '«{part}»: для профиля нужно минимум 3 точки.',
  '{part}: the profile must stay inside its {w} × {h} mm blank, in whole millimetres.':
    '«{part}»: профиль должен оставаться внутри заготовки {w} × {h} мм, в целых миллиметрах.',
  '{part}: the profile has no area.': '«{part}»: у профиля нет площади.',
  'Sides join sides': 'Боковины к боковинам',
  'Same placement': 'Одинаковое размещение',
  'Back to wall': 'Спиной к стене',
  'Depth match': 'Одинаковая глубина',
  'Height match': 'Одинаковая высота',
  Family: 'Семейство',
  'only sides join: a back or a front never snaps to another piece':
    'соединяются только боковины: задняя стенка или фасад никогда не примыкают к другому изделию',
  'side to side only floor unit with floor unit and wall unit with wall unit':
    'бок о бок только напольный с напольным и навесной с навесным',
  'only the back of a piece goes against a wall; a side goes against a wall only in a corner':
    'к стене ставится только задняя сторона изделия; боковиной к стене — только в углу',
  'depth match: floor units side by side should be equally deep':
    'одинаковая глубина: напольные модули бок о бок должны быть одной глубины',
  'height match: base units under one worktop should be equally high':
    'одинаковая высота: нижние модули под одной столешницей должны быть одной высоты',
  'family rule: pieces join side by side only when their catalog families share a room':
    'правило семейств: изделия соединяются бок о бок, только если их семейства каталога относятся к одной комнате',
  'touching side by side': 'соприкасаются бок о бок',
  'touching side by side under one run worktop':
    'соприкасаются бок о бок под одной общей столешницей',
  'both pieces come from catalog families': 'оба изделия из семейств каталога',
  // ADR-207: document validation.
  'Assembly steps need schemaVersion 9': 'Шаги сборки требуют schemaVersion 9',
  'Invalid assembly steps': 'Недопустимые шаги сборки',
  'Merged assembly steps need schemaVersion 13':
    'Объединённые шаги сборки требуют schemaVersion 13',
  'Invalid merged assembly steps': 'Недопустимые объединённые шаги сборки',
  'Backrest and side panel ends need schemaVersion 9':
    'Сторона спинки и боковой панели требует schemaVersion 9',
  'Invalid backrest or side panel end': 'Недопустимая сторона спинки или боковой панели',
  'Connection kinds need project schemaVersion {v}':
    'Виды соединений требуют schemaVersion проекта {v}',
  'Catalog origin rooms need schemaVersion 9':
    'Комнаты происхождения из каталога требуют schemaVersion 9',
  'Invalid catalog origin rooms': 'Неверные комнаты происхождения из каталога',
  'Piece variables need schemaVersion 9': 'Переменные изделия требуют schemaVersion 9',
  'Invalid piece bindings': 'Неверные привязки изделия',
  'Invalid staggered rows': 'Неверные смещённые ряды',
  'A mirrored sink drawer needs schemaVersion 17':
    'Зеркальный ящик под мойку требует schemaVersion 17',
  'Closed panels need schemaVersion 19': 'Глухим панелям нужна schemaVersion 19',
  'Invalid closed panel': 'Неверная глухая панель',
  '{name}: its closed panels on the rear were removed, the piece now has a back.':
    '{name}: глухие панели сзади убраны, у изделия теперь есть задняя стенка.',
  'A cabinet with no top needs schemaVersion 18': 'Шкафу без крышки нужна schemaVersion 18',
  'Mirrored sliding doors need schemaVersion 16':
    'Зеркальные раздвижные двери требуют schemaVersion 16',
  'Staggered rows need schemaVersion 10': 'Смещённые ряды требуют schemaVersion 10',
  'The closed panels on the rear were left out: this piece has a back.':
    'Закрытые панели сзади не добавлены: у этого изделия есть задняя стенка.',
  'Open both sides needs a piece with no back':
    'Открыто с двух сторон — только для изделия без задней стенки',
  'Open both sides needs schemaVersion 11': 'Открыто с двух сторон требует schemaVersion 11',
  'A kit needs schemaVersion 12': 'Комплекту нужна schemaVersion 12',
  'Invalid kit': 'Неверный комплект',
  'The room Custom needs schemaVersion 12': 'Комнате «Особое» нужна schemaVersion 12',
  'Locked in a kit. Unlock all edits to change it.':
    'Заблокировано в комплекте. Снимите блокировку правок, чтобы изменить.',
  'Row {i} does not follow the widths {a}, {b} and {c} mm: no mix of them fills {w} mm. Change the widths, or keep the row as set by hand.':
    'Ряд {i} не соответствует ширинам {a}, {b} и {c} мм: никакое их сочетание не заполняет {w} мм. Измените ширины или оставьте ряд заданным вручную.',
  'A divider in row {i} lines up with one in the row above.':
    'Перегородка в ряду {i} совпадает с перегородкой в ряду выше.',
  'not a valid decor': 'неверный декор',
  'not a valid gap mark': 'неверная отметка пробела',
  "a setting of this device's backup": 'настройка резервной копии этого устройства',
  'not a valid setting': 'неверная настройка',
  'not a valid band': 'неверная кромка',
  'not a valid recently deleted item': 'неверный элемент из недавно удалённых',
  'not a valid account link': 'неверная связь с аккаунтом',
  'links an item this restore did not bring back':
    'связывает элемент, который это восстановление не вернуло',
  'Missing template id or name': 'Нет id или названия шаблона',
  '3D model row must be an object': 'Строка 3D-модели должна быть объектом',
  '3D model name missing': 'Нет названия 3D-модели',
  '3D model format must be glb or gltf': 'Формат 3D-модели должен быть glb или gltf',
  '3D model file missing or too large': 'Файл 3D-модели отсутствует или слишком большой',
  '3D model size must be whole mm': 'Размер 3D-модели должен быть в целых мм',
  '3D model triangle count invalid': 'Неверное число треугольников 3D-модели',
  '3D model thumbnail must be a PNG': 'Миниатюра 3D-модели должна быть PNG',
  '3D model date missing': 'Нет даты 3D-модели',
  'picture date missing': 'нет даты картинки',
  'picture bytes missing': 'нет данных картинки',
  'picture bytes do not match its type': 'данные картинки не соответствуют её типу',
  'The file holds {n} pictures; {over} over the limit of {max} were skipped.':
    'В файле {n} картинок; {over} сверх предела {max} пропущено.',
  'leftovers need schemaVersion 15': 'остаткам нужна schemaVersion 15',
  'at most {n} pieces': 'не более {n} кусков',
  'sizes must be whole mm from 1 to 20 000': 'размеры — целые мм от 1 до 20 000',
  'Invalid leftovers for {name}: {problem}': 'Неверные остатки для {name}: {problem}',
  'The scan has no two clear floor and ceiling levels.':
    'В скане нет двух чётких уровней пола и потолка.',
  'The scan has no usable walls at this height.': 'На этой высоте в скане нет пригодных стен.',
  'The scan walls do not close into one loop: a wall is open or joins more than two walls.':
    'Стены скана не замыкаются в один контур: стена разомкнута или соединяет больше двух стен.',
  'The scan has more than one separate wall loop; import one room at a time.':
    'В скане больше одного отдельного контура стен; импортируйте по одной комнате.',
  'Wall {n} is {a}° off the room axes (more than {max}°), so it was not changed.':
    'Стена {n} отклонена от осей комнаты на {a}° (больше {max}°), поэтому она не менялась.',
  'The scan walls do not alternate between the two axes, so they cannot close square.':
    'Стены скана не чередуются по двум осям, поэтому не замыкаются под прямым углом.',
  'The ceiling of the scan is not above its floor.': 'Потолок скана не выше его пола.',
  'The scan has no floor to take the room from.':
    'В скане нет пола, по которому можно построить комнату.',
  'The floor edge is slanted or ragged, so it does not make straight walls along two axes.':
    'Край пола косой или рваный, поэтому из него не получаются прямые стены по двум осям.',
  'The scan floor is too large to read.': 'Пол скана слишком велик для чтения.',
  'The scan has more than one separate floor area; import one room at a time.':
    'В скане несколько отдельных участков пола; импортируйте по одной комнате.',
  'Move must be a whole number of millimetres.': 'Сдвиг должен быть целым числом миллиметров.',
  'Turn must be a whole number of degrees.': 'Поворот должен быть целым числом градусов.',
  'Move must be within ±{max} mm.': 'Сдвиг должен быть в пределах ±{max} мм.',
  'Turn must be within ±{max} degrees.': 'Поворот должен быть в пределах ±{max} градусов.',
  'Scale must be a number above 0.': 'Масштаб должен быть числом больше 0.',
  'Scale must be between {min} and {max}.': 'Масштаб должен быть от {min} до {max}.',
  'The values could not be read.': 'Значения не удалось прочитать.',
  'This node has a transform that cannot be edited here (shear or no size).':
    'У этого узла преобразование, которое здесь нельзя править (перекос или нулевой размер).',
  'The wall ring found in the model does not match its floor, so it was not used as the outline.':
    'Кольцо стен, найденное в модели, не совпадает с её полом, поэтому контур по нему не взят.',
  '{name} moves with it and stops at wall {n}; Move alone moves a piece by itself.':
    '{name} движется вместе с ним и упирается в стену {n}; «Двигать отдельно» двигает изделие одно.',
  '{name} would go into wall {n}, so it stays.':
    '{name} остаётся на месте: иначе зайдёт в стену {n}.',
  'Only a cabinet can be split (not corners, desks, frames, panels or panel sets).':
    'Разделить можно только шкаф (не угловой, не стол, не каркас, не щит и не набор щитов).',
  'It has no divider or fixed shelf across the whole piece to split at.':
    'В нём нет перегородки или неподвижной полки через всё изделие, по которой можно разделить.',
  'Its size, turn, boards or construction is locked; unlock it first.':
    'Его размер, поворот, плиты или конструкция заблокированы; сначала разблокируйте.',
  'It is a kit; unlock all its edits first.': 'Это комплект; сначала снимите блокировку правок.',
  'It has parts marked as owned or products added to its shopping list, which cannot be divided between two pieces; remove them first.':
    'В нём есть детали, отмеченные как имеющиеся, или товары, добавленные в список покупок; их нельзя разделить между двумя изделиями, сначала уберите их.',
  'A board or edge band chosen for the divider at the cut, or for a part it no longer has, cannot be kept; reset it first.':
    'Плиту или кромку, выбранную для перегородки на месте разреза или для детали, которой больше нет, сохранить нельзя; сначала сбросьте её.',
  'A bound size or position cannot be kept on the two pieces; remove its binding first.':
    'Привязанный размер или положение нельзя сохранить на двух изделиях; сначала удалите привязку.',
  'It shares a side with another piece; undo the shared sides first.':
    'У него общая боковина с другим изделием; сначала отмените общие боковины.',
  'A run part, run handle, sink, hob or common panel belongs to it; remove it first to split at a fixed shelf.':
    'К нему относится деталь ряда, ручка ряда, мойка, варочная панель или общий щит; сначала уберите это, чтобы разделить по неподвижной полке.',
  'A sink or hob cut-out cannot keep its place on one of the two pieces.':
    'Вырез под мойку или варочную панель не может сохранить своё место на одном из двух изделий.',
  'It is turned at an angle.': 'Оно повёрнуто под углом.',
  'A front covers the whole piece across the dividers; remove it first.':
    'Фасад закрывает всё изделие поверх перегородок; сначала уберите его.',
  'Its rows are staggered; a staggered split cannot be cut.':
    'Его ряды смещены; смещённое деление разрезать нельзя.',
  'Fix the errors in this piece first.': 'Сначала исправьте ошибки в этом изделии.',
  'The piece is not in the project.': 'Этого изделия нет в проекте.',
  'This is a set copy; split the set-1 piece instead.':
    'Это копия из набора; разделите изделие набора 1.',
  'One of them is a set copy; merge the set-1 piece instead.':
    'Одно из них — копия из набора; объедините изделие набора 1.',
  'There is no such divider to split at.': 'Такой перегородки для разделения нет.',
  'The part next to the cut would have no room left.':
    'Для части рядом с разрезом не останется места.',
  'One of the two pieces would not fit its contents; the split was not made.':
    'Одно из двух изделий не вместит своё содержимое; разделение не выполнено.',
  'One of the two pieces would be too narrow.': 'Одно из двух изделий будет слишком узким.',
  'It sits on another piece and is turned sideways; place it on the floor first.':
    'Оно стоит на другом изделии и повёрнуто боком; сначала поставьте его на пол.',
  // A project's own leftovers per merged board (ADR-317).
  'Leftovers need project schemaVersion {v}': 'Остатки требуют schemaVersion проекта {v}',
  'Invalid leftovers': 'Неверные остатки',
  'not a board key': 'не ключ плиты',
  // Shelf-pin holes on a cut-list row
  'left face (seen from the front):': 'левая пласть (вид спереди):',
  'right face (seen from the front):': 'правая пласть (вид спереди):',
  'cut-out {w} × {h} mm at {u}/{v} mm from left/bottom':
    'вырез {w} × {h} мм в {u}/{v} мм от левого/нижнего края',
  'sink cut-out {w} × {d} mm at {x} mm from left and {z} mm from front':
    'вырез под мойку {w} × {d} мм, в {x} мм от левого края и {z} мм от переднего',
  'hob cut-out {w} × {d} mm at {x} mm from left and {z} mm from front':
    'вырез под варочную панель {w} × {d} мм, в {x} мм от левого края и {z} мм от переднего',
  'profile {w} × {h} mm, drawn by you': 'профиль {w} × {h} мм, нарисован вами',
  'rounded edge R{s} mm': 'скруглённая кромка R{s} мм',
  'bevelled edge {s} mm': 'скошенная кромка {s} мм',
  'fixing holes at {list} mm, guidance from your values':
    'отверстия под крепёж в {list} мм, ориентировочно, по вашим значениям',
  'sink cut-out {w} × {d} mm': 'вырез под мойку {w} × {d} мм',
  'hob cut-out {w} × {d} mm': 'вырез под варочную панель {w} × {d} мм',
  'mitre joint': 'соединение под 45°',
  'butt joint against {other}': 'соединение встык с {other}',
  'handle holes ø{d} at': 'отверстия под ручку ø{d}:',
  'handle hole ø{d} at': 'отверстие под ручку ø{d}:',
  'mm from left/bottom': 'мм от левого/нижнего края',
  'cut to template ({n} points)': 'раскрой по шаблону (точек: {n})',
  ', one face': ', одна пласть',
  '{rows} rows × {holes|# hole|# holes} ø{d}, {edge} mm from edges':
    'ряды: {rows} × {holes} отв. ø{d}, {edge} мм от краёв',
  '{rows} rows × {holes|# hole|# holes} ø{d}, {rear} mm from rear edge and {front} mm from front edge':
    'ряды: {rows} × {holes} отв. ø{d}, {rear} мм от заднего края и {front} мм от переднего края',
  ', at {at} mm from bottom edge': ', на высоте {at} мм от нижнего края',
  ', at {at} mm from bottom edge, every {pitch} mm':
    ', на высоте {at} мм от нижнего края, шаг {pitch} мм',
  'The back oversize must be a whole number of mm from 0 to {n}.':
    'Припуск задней стенки должен быть целым числом мм от 0 до {n}.',
  'The back oversize must be a whole number of mm from 0 to {n}':
    'Припуск задней стенки должен быть целым числом мм от 0 до {n}',
  'A back oversize needs schemaVersion 20': 'Для припуска задней стенки нужна schemaVersion 20',
  'Anchoring to a wall cover needs schemaVersion 20':
    'Для крепления к стеновой панели нужна schemaVersion 20',
  'A common panel band needs project schemaVersion {v}':
    'Для кромки общей детали нужна schemaVersion проекта {v}',
  'back oversize': 'припуск задней стенки',
  'Back cut larger by': 'Припуск задней стенки',
  'Added to the cut width and height; the drawing keeps the cabinet size.':
    'Добавляется к ширине и высоте распила; на чертеже размер шкафа не меняется.',
  'Anchored to a wall cover': 'Крепление к стеновой панели',
  'Position only; the hardware list asks you to choose the fixing.':
    'Только положение; в списке фурнитуры нужно выбрать крепёж.',
  'A handle depth or drawers under a frame need schemaVersion 21':
    'Для глубины ручки или ящиков под каркасом нужна schemaVersion 21',
  'Invalid drawers under the frame': 'Недопустимые ящики под каркасом',
  'Drawers {h} mm high and {d} mm deep do not fit under this top.':
    'Ящики высотой {h} мм и глубиной {d} мм не помещаются под этой столешницей.',
  'Drawers {h} mm high and {d} mm deep do not fit under the side rails ({free} mm free).':
    'Ящики высотой {h} мм и глубиной {d} мм не помещаются под боковыми царгами (свободно {free} мм).',
  'Fix the drawer cabinet to the frame: the fixings are not listed.':
    'Прикрепите тумбу с ящиками к каркасу: крепёж не указан в списке.',
  'Cabinet height': 'Высота тумбы',
  'Cabinet depth': 'Глубина тумбы',
  'Opening side': 'Сторона открывания',
  'Handle depth': 'Глубина ручки',
  'How far the handle stands out. 0 = not set.': 'Насколько выступает ручка. 0 = не задано.',
  'A back oversize on a corner unit needs schemaVersion 21':
    'Для увеличения задней стенки углового шкафа нужна schemaVersion 21',
} satisfies Record<string, string>;
