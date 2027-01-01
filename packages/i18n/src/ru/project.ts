/** Russian text for project (ADR-153). Key: the English text; value: the Russian text. */
export const ru_project = {
  'Plan: arrow keys move the cross, Enter sets a point':
    'План: стрелки двигают перекрестие, Enter ставит точку',
  'Cross at {x}, {z} mm': 'Перекрестие: {x}, {z} мм',
  'The 3D model could not be turned into a room. Try another .glb or .gltf file, or draw the room.':
    'Не удалось построить комнату из 3D-модели. Выберите другой файл .glb или .gltf или нарисуйте комнату.',
  'The saved piece could not be read from this device. Try again.':
    'Не удалось прочитать сохранённое изделие с этого устройства. Попробуйте ещё раз.',
  '{d|# door|# doors} and {w|# window|# windows} found in the model.':
    'В модели найдено: {d|# дверь|# двери|# дверей} и {w|# окно|# окна|# окон}.',
  'No doors or windows were looked for: the model could not be matched to this room.':
    'Двери и окна не искались: модель не удалось сопоставить с этой комнатой.',
  'The search for doors and windows failed.': 'Поиск дверей и окон не удался.',
  '{n|# shape looked like an opening but was not a clear rectangle.|# shapes looked like openings but were not clear rectangles.}':
    '{n|# форма похожа на проём, но не является чётким прямоугольником.|# формы похожи на проёмы, но не являются чёткими прямоугольниками.|# форм похожи на проёмы, но не являются чёткими прямоугольниками.}',
  '{n|# wall could not be searched for openings.|# walls could not be searched for openings.}':
    '{n|# стену не удалось проверить на проёмы.|# стены не удалось проверить на проёмы.|# стен не удалось проверить на проёмы.}',
  '{label} on wall {n} was left out: {why}': 'Проём «{label}» на стене {n} пропущен: {why}',
  'The wall pictures were not drawn because the room changed.':
    'Изображения стен не нарисованы, потому что комната изменилась.',
  'Drawn before that: {walls}.': 'До этого нарисованы: {walls}.',
  'None were drawn before that.': 'До этого ни одно не было нарисовано.',
  'The wall pictures were not drawn because the model is no longer held for this room.':
    'Изображения стен не нарисованы: модель для этой комнаты больше не хранится.',
  'Wall pictures are drawn from the shapes and colours of the model, because a 3D file carries no images.':
    'Изображения стен рисуются по формам и цветам модели, потому что 3D-файл не содержит изображений.',
  '{n} of {m} wall pictures drawn.': 'Нарисовано изображений стен: {n} из {m}.',
  'Drawing wall {n} of {m}': 'Рисование стены {n} из {m}',
  'The model uses skinned meshes, which a room import does not support.':
    'Модель использует скиннинговые меши; импорт комнаты их не поддерживает.',
  'Wall {n} turned {a}° onto its axis.': 'Стена {n} повёрнута на {a}° на свою ось.',
  'The floor and ceiling of the model are not clearly separate levels, so the height of {h} mm may be wrong. Check it before you use the room.':
    'Пол и потолок модели не являются чётко разделёнными уровнями, поэтому высота {h} мм может быть неверной. Проверьте её, прежде чем использовать комнату.',
  '{n|# point of the model is not a number and was left out.|# points of the model are not numbers and were left out.}':
    '{n|# точка модели не является числом и пропущена.|# точки модели не являются числами и пропущены.|# точек модели не являются числами и пропущены.}',
  '{n|# triangle of the model refers to a point it does not have and was left out.|# triangles of the model refer to points they do not have and were left out.}':
    '{n|# треугольник модели ссылается на отсутствующую точку и пропущен.|# треугольника модели ссылаются на отсутствующие точки и пропущены.|# треугольников модели ссылаются на отсутствующие точки и пропущены.}',
  '{n|# wall piece shorter than 0.5 mm at the measured height was left out.|# wall pieces shorter than 0.5 mm at the measured height were left out.}':
    '{n|# отрезок стены короче 0,5 мм на высоте измерения пропущен.|# отрезка стен короче 0,5 мм на высоте измерения пропущены.|# отрезков стен короче 0,5 мм на высоте измерения пропущены.}',
  '{name} was drawn at {p} pixels per metre instead of {q}, because its picture would be longer than {max} pixels.':
    '{name} нарисована с разрешением {p} пикселей на метр вместо {q}, потому что изображение было бы длиннее {max} пикселей.',
  "The model's walls cannot be matched to this room, so wall pictures from it are not offered.":
    'Стены модели не удалось сопоставить с этой комнатой, поэтому изображения стен из неё не предлагаются.',
  '3D model file for the room': 'Файл 3D-модели для комнаты',
  'Reading the 3D model…': 'Чтение 3D-модели…',
  'Import room from 3D model': 'Импортировать комнату из 3D-модели',
  'Room from the 3D model': 'Комната из 3D-модели',
  '{file}: {w} × {d} × {h} mm': '{file}: {w} × {d} × {h} мм',
  'The walls of the model do not close, so the outline was taken from its floor. Check the sizes before you use it.':
    'Стены модели не замкнуты, поэтому контур взят по её полу. Проверьте размеры, прежде чем использовать его.',
  "Measured from the model's walls {n} mm above the floor. Walls are straight lines; wall thickness is ignored.":
    'Измерено по стенам модели на высоте {n} мм над полом. Стены — прямые линии; толщина стен не учитывается.',
  "Taken from the model's floor. Walls are straight lines; wall thickness is ignored.":
    'Взято по полу модели. Стены — прямые линии; толщина стен не учитывается.',
  'Replace the room with the one from the 3D model? Its doors, windows, outlets and backgrounds go too. The pieces stay.':
    'Заменить комнату комнатой из 3D-модели? Её двери, окна, розетки и фоны тоже исчезнут. Изделия останутся.',
  'Wall pictures from the 3D model': 'Картинки стен из 3D-модели',
  'Room made from the 3D model.': 'Комната создана из 3D-модели.',
  'Use this room': 'Использовать эту комнату',
  Retry: 'Повторить',
  'The project template could not be exported.': 'Не удалось экспортировать шаблон проекта.',
  'The project template could not be deleted from this device.':
    'Не удалось удалить шаблон проекта с этого устройства.',
  'The project could not be created on this device.':
    'Не удалось создать проект на этом устройстве.',
  'The project template could not be renamed on this device.':
    'Не удалось переименовать шаблон проекта на этом устройстве.',
  'Versions could not be read from this device.': 'Не удалось прочитать версии на этом устройстве.',
  'The version could not be saved on this device.':
    'Не удалось сохранить версию на этом устройстве.',
  'The version could not be restored.': 'Не удалось восстановить версию.',
  'The version could not be deleted from this device.':
    'Не удалось удалить версию с этого устройства.',
  'The project changed while saving the version. Try restoring again.':
    'Проект изменился во время сохранения версии. Повторите восстановление.',
  'The prepared picture was not applied because its wall or background changed.':
    'Подготовленное изображение не применено: стена или её фон изменились.',
  'front faces you': 'фасад к вам',
  'front faces right': 'фасад вправо',
  'front faces the back wall': 'фасад к задней стене',
  'front faces left': 'фасад влево',
  'The saved piece this came from no longer exists.':
    'Сохранённого изделия, из которого взята эта копия, больше нет.',
  'Replace “{name}” in this project with the current saved version? Position, turn and quantity stay.':
    'Заменить «{name}» в этом проекте текущей сохранённой версией? Положение, поворот и количество сохранятся.',
  'Updated from the saved piece.': 'Обновлено из сохранённого изделия.',
  'Saw cut (kerf) for this project': 'Пропил для этого проекта',
  Project: 'Проект',
  'About the project': 'О проекте',
  'Pieces are cut and bought together. Each piece is a copy; editing it here never changes your saved pieces.':
    'Изделия раскраиваются и закупаются вместе. Каждое изделие — копия; правка здесь не меняет ваши сохранённые изделия.',
  Pieces: 'Изделия',
  'No pieces yet. Add a cabinet, a corner unit or a desk to start.':
    'Изделий пока нет. Для начала добавьте шкаф, угловой модуль или стол.',
  'Selected piece: {name}': 'Выбранное изделие: {name}',
  'Size locked': 'Размер закреплён',
  'Edit this piece': 'Изменить изделие',
  'Open in the piece editor': 'Открыть в редакторе изделия',
  'Update from saved piece': 'Обновить из сохранённого',
  'Let the piece be moved and turned again': 'Снова разрешить перемещать и поворачивать изделие',
  'Keep the piece where it is: nothing moves or turns it':
    'Оставить изделие на месте: ничто его не сдвинет и не повернёт',
  Unlock: 'Открепить',
  Lock: 'Закрепить',
  'Let the piece be resized again': 'Снова разрешить менять размер изделия',
  'Keep its width, height and depth: nothing resizes it':
    'Сохранить ширину, высоту и глубину: ничто не изменит размер',
  'Unlock size': 'Открепить размер',
  'Size, boards and construction': 'Размер, материалы и конструкция',
  'It stays {x} mm from the left and {z} mm from the back, {side}; turn, place and gap are off until it is unlocked. Its size and boards can still be changed.':
    'Оно остаётся в {x} мм слева и {z} мм от задней стены, {side}; поворот, размещение и зазор недоступны, пока его не открепят. Размер и материалы по-прежнему можно менять.',
  'Exact angle…': 'Точный угол…',
  'Rotation (°)': 'Поворот (°)',
  'About rotation': 'О повороте',
  "Whole degrees, 0 to 359, about the piece's centre. Overlaps, the room and door clearances are checked on the turned piece. A piece at an angle is not part of a run, so it gets no shared worktop or plinth.":
    'Целые градусы, от 0 до 359, вокруг центра изделия. Пересечения, комната и зазоры для дверец проверяются по повёрнутому изделию. Изделие под углом не входит в ряд, поэтому не получает общей столешницы или цоколя.',
  'Gap to {name} on the left': 'Зазор до «{name}» слева',
  'Move the pieces on its right too': 'Сдвигать и изделия справа',
  'No piece on its left at this height; set “From left” to place it.':
    'Слева на этой высоте изделий нет; задайте «От левого края», чтобы разместить его.',
  Clearance: 'Зазоры',
  Merge: 'Объединить',
  '{name}, {thickness} mm (your list)': '{name}, {thickness} мм (ваш список)',
  ', {n} skipped: {list}': ', пропущено {n}: {list}',
  'Apply to': 'Применить к',
  'Whole project': 'Весь проект',
  'Linked: {n} copies': 'Связано: {n|# копия|# копии|# копий}',
  'A change to this piece changes every copy, inside too.':
    'Изменение этого изделия меняет каждую копию, в том числе внутри.',
  'A change to this piece changes it alone and unlinks it.':
    'Изменение меняет только это изделие и отвязывает его.',
  'Change all copies': 'Менять все копии',
  'Arrange this piece': 'Расстановка изделия',
  'Duplicate (Ctrl+D)': 'Дублировать (Ctrl+D)',
  'A copy that changes with this piece': 'Копия, которая меняется вместе с этим изделием',
  'Add a linked copy': 'Добавить связанную копию',
  'Moved, nothing to mirror inside: {reasons}.': 'Перемещено, внутри нечего отражать: {reasons}.',
  'Mirror the run ({n} pieces)': 'Отразить ряд ({n|# изделие|# изделия|# изделий})',
  'Nothing touches it on the left or right. Set the gap to 0 next to another cabinet to merge the two.':
    'Слева и справа к нему ничто не примыкает. Установите зазор 0 рядом с другим шкафом, чтобы объединить их.',
  'Merge with {name} on the right': 'Объединить с «{name}» справа',
  'Merge with {name} on the left': 'Объединить с «{name}» слева',
  'Merge “{a}” and “{b}” into one cabinet? The two sides that meet become one divider; each keeps its contents and fronts. Undo brings the two pieces back.':
    'Объединить «{a}» и «{b}» в один шкаф? Две соприкасающиеся боковины станут одной перегородкой; каждый сохранит своё наполнение и фасады. Отмена вернёт два изделия.',
  'Merge with right piece': 'Объединить с правым изделием',
  'Merge with left piece': 'Объединить с левым изделием',
  Placed: 'Размещение',
  Floor: 'Пол',
  'Stands on the floor': 'Стоит на полу',
  'Hung on the wall at a height': 'Подвешено на стене на высоте',
  'On a piece': 'На изделии',
  'Stands on, or hangs above, another piece and follows it':
    'Стоит на другом изделии или висит над ним и следует за ним',
  Anywhere: 'Где угодно',
  'Set all three distances yourself': 'Задайте все три расстояния сами',
  'On or above': 'На или над',
  'About on or above': 'О размещении на или над',
  'Backs line up; it moves with the piece below.':
    'Задние стенки выравниваются; изделие движется вместе с нижним.',
  'Gap above it': 'Зазор над ним',
  '0 = stands on it': '0 = стоит на нём',
  'From its left edge': 'От его левого края',
  'Above floor': 'Над полом',
  'Add pieces to see them on the plan.': 'Добавьте изделия, чтобы увидеть их на плане.',
  'Tap the corners of the room, going round it ({n} so far). Walls snap along the room.':
    'Нажимайте на углы комнаты по порядку (пока {n}). Стены привязываются вдоль комнаты.',
  'Close the room': 'Замкнуть комнату',
  'Room plan, seen from above. Select a piece.': 'План комнаты, вид сверху. Выберите изделие.',
  Select: 'Выбор',
  'About the plan': 'О плане',
  'Snaps within {range} mm to walls and neighbours; hold Alt to place freely.':
    'Привязка в пределах {range} мм к стенам и соседям; удерживайте Alt, чтобы ставить свободно.',
  'Pieces go exactly where dropped.': 'Изделия встают точно туда, куда их отпустили.',
  "Seen from above. The yellow edge is each piece's front; dashed pieces hang on the wall; red dashes show where a selected piece's doors or drawers cannot open. Drag a piece, or use the arrow keys on it, to move it; Esc cancels a drag. R turns the focused piece about its centre. Shift- or Ctrl-click adds pieces to the selection (Select on a phone); drag on empty plan to draw a box; tap a spot again to reach a piece under another; Ctrl+A selects all. Drag the round handle in front of the selected piece to turn it to any degree ([ and ] turn by 1°). A grouped piece selects its group first, then itself. With Snap on, a dropped piece joins a wall, an inside corner or a neighbour’s side within {range} mm; arrow keys never snap.":
    'Вид сверху. Жёлтая кромка — фасад каждого изделия; пунктирные изделия висят на стене; красный пунктир показывает, где дверцы или ящики выбранного изделия не могут открыться. Перетащите изделие или используйте стрелки, чтобы его переместить; Esc отменяет перетаскивание. R поворачивает изделие в фокусе вокруг центра. Shift- или Ctrl-щелчок добавляет изделия к выбору (на телефоне — «Выбор»); протяните по пустому плану, чтобы выделить рамкой; нажмите на то же место ещё раз, чтобы выбрать изделие под другим; Ctrl+A выбирает всё. Перетащите круглую ручку перед выбранным изделием, чтобы повернуть его на любой градус ([ и ] поворачивают на 1°). Изделие в группе сначала выбирает свою группу, затем себя. С включённой привязкой отпущенное изделие примыкает к стене, внутреннему углу или боковине соседа в пределах {range} мм; стрелки никогда не привязывают.',
  'Back wall': 'Задняя стена',
  '{name}, {w} by {d} mm': '{name}, {w} на {d} мм',
  ', locked': ', закреплено',
  'Needed to open; something is in the way': 'Нужно для открывания; что-то мешает',
  'Selected space inside the piece': 'Выбранное пространство внутри изделия',
  '{label}: keep backs, plinths and worktops clear':
    '{label}: держите задние стенки, цоколи и столешницы свободными',
  '{label}: keep free for the swing': '{label}: оставьте свободным для открывания',
  '{label}: door swing': '{label}: открывание двери',
  'Room seen from the front. Select a piece.': 'Комната, вид спереди. Выберите изделие.',
  'About the front view': 'О виде спереди',
  'Seen from the front. Sizes in mm: overall in yellow, the selected piece in green.':
    'Вид спереди. Размеры в мм: общие — жёлтым, выбранного изделия — зелёным.',
  'The room height and the doors, windows and obstacles on the back wall are outlined.':
    'Показаны высота комнаты и двери, окна и препятствия на задней стене.',
  'Room height {h}': 'Высота комнаты {h}',
  '{label} on the back wall': '{label} на задней стене',
  '{name}, {w} wide, {h} high': '{name}, ширина {w}, высота {h}',
  'The wizard; the piece is saved on this device and added to this project.':
    'Мастер; изделие сохраняется на этом устройстве и добавляется в этот проект.',
  'Your saved pieces': 'Ваши сохранённые изделия',
  'A copy is added; “Update from saved piece” pulls later changes.':
    'Добавляется копия; «Обновить из сохранённого» подтягивает последующие изменения.',
  'Project templates': 'Шаблоны проектов',
  '{n|# piece|# pieces}, added together; tap the plan to place them.':
    '{n|# изделие|# изделия|# изделий}, добавляются вместе; нажмите на план, чтобы разместить их.',
  'Suggest the run parts again for where the pieces are now? Parts you removed come back.':
    'Предложить детали ряда заново для текущего положения изделий? Удалённые детали вернутся.',
  'About run parts': 'О деталях ряда',
  'For rows of base units side by side: one worktop, a filler in each gap, a cover panel on each open end, and one plinth along the run when the cabinets stand on their bottoms (it replaces their own plinths). Add a worktop over chosen pieces, or a crown, pelmet or ceiling filler over wall and tall units.':
    'Для рядов нижних модулей бок о бок: одна столешница, доборная планка в каждом зазоре, декоративная панель на каждом открытом торце и один цоколь вдоль ряда, когда шкафы стоят на своём дне (он заменяет их собственные цоколи). Добавьте столешницу над выбранными изделиями или карниз, нижний карниз или потолочную планку над навесными и высокими модулями.',
  'updated: {what}': 'обновлено: {what}',
  'Remove {name}': 'Убрать {name}',
  '{n|# removed part stays|# removed parts stay} removed.':
    '{n|# удалённая деталь остаётся|# удалённые детали остаются|# удалённых деталей остаются} удалёнными.',
  'Cut fillers this much wider to scribe them to fit; 0 = exact':
    'Выпиливать доборные планки шире на эту величину для подгонки по месту; 0 = точно',
  'Keep run parts up to date': 'Обновлять детали ряда автоматически',
  'Suggest worktop, plinth, fillers and covers':
    'Предложить столешницу, цоколь, доборные планки и декоративные панели',
  'Suggest run parts': 'Предложить детали ряда',
  'L-shape': 'Г-образная',
  'U-shape': 'П-образная',
  'Remove door': 'Убрать дверь',
  'Remove window': 'Убрать окно',
  'Remove obstacle': 'Убрать препятствие',
  'Remove pipe': 'Убрать трубу',
  'Remove outlet': 'Убрать розетку',
  'Add the room to check the pieces against its walls, doors, windows, obstacles, pipes and outlets.':
    'Добавьте комнату, чтобы проверять изделия по её стенам, дверям, окнам, препятствиям, трубам и розеткам.',
  'Add the room': 'Добавить комнату',
  'Draw the room': 'Нарисовать комнату',
  'Room width': 'Ширина комнаты',
  'Room depth': 'Глубина комнаты',
  'Alcove width': 'Ширина ниши',
  'Alcove depth': 'Глубина ниши',
  'Alcove from the left': 'Ниша от левого края',
  'Notch from the left': 'Выступ от левого края',
  'Drawn or edited wall by wall.': 'Нарисована или изменена по стенам.',
  'Use a ready shape instead': 'Использовать готовую форму',
  'Measure your ceiling': 'Измерьте высоту потолка',
  'Draw the room again': 'Нарисовать комнату заново',
  'Doors, windows, obstacles, pipes and outlets': 'Двери, окна, препятствия, трубы и розетки',
  'None yet.': 'Пока нет.',
  On: 'На',
  'Free-standing': 'Отдельно стоящее',
  "From the wall's start": 'От начала стены',
  'Sill height': 'Высота подоконника',
  'Bottom above floor': 'Низ над полом',
  'Comes out': 'Выступает',
  'Add door': 'Добавить дверь',
  'Add window': 'Добавить окно',
  'Add obstacle': 'Добавить препятствие',
  'Add pipe': 'Добавить трубу',
  'Add outlet': 'Добавить розетку',
  // ADR-299: the outlet distances the user sets.
  'Outlet distances (your rule)': 'Расстояния от розеток (ваше правило)',
  'Your own rule: an outlet nearer than this gives a warning. Empty = no check; the app has no built-in distances.':
    'Ваше собственное правило: розетка ближе этого даёт предупреждение. Пусто = без проверки; встроенных расстояний в приложении нет.',
  'Outlet to a sink': 'Розетка — мойка',
  'Outlet to a hob': 'Розетка — варочная панель',
  'Outlet to a pipe': 'Розетка — труба',
  'No check': 'Без проверки',
  'A whole number of 1 mm or more, or empty for no check.':
    'Целое число от 1 мм или пусто, чтобы не проверять.',
  'Remove the room? The pieces stay.': 'Убрать комнату? Изделия останутся.',
  'Remove the room': 'Убрать комнату',
  // ADR-160: the side panel reordered by use.
  'All pieces ({n})': 'Все изделия ({n})',
  'Back to the pieces': 'Назад к изделиям',
  'Previous piece': 'Предыдущее изделие',
  'Next piece': 'Следующее изделие',
  '{w} × {d} mm of floor, {h} mm high': '{w} × {d} мм пола, высота {h} мм',
  'More: clearance, merge': 'Ещё: зоны, объединение',
  'More actions': 'Другие действия',
  Linked: 'Связанная',
  'Move alone': 'Двигать отдельно',
  'The next move leaves the connected pieces where they are; then it turns off':
    'Следующее перемещение оставляет соединённые детали на месте, затем выключается',
  '{name}: {message}': '{name}: {message}',
  'Prices could not be read': 'Не удалось прочитать цены',
  'Earliest kept step': 'Самый ранний сохранённый шаг',
  'An amount, for example 12.50': 'Сумма, например 12.50',
  'A number above 0, for example 1 or 0.5.': 'Число больше 0, например 1 или 0.5.',
  'The print window was blocked. Allow pop-ups for this site, then print again.':
    'Окно печати заблокировано. Разрешите всплывающие окна для этого сайта и напечатайте снова.',
  'The prices could not be saved on this device.': 'Не удалось сохранить цены на этом устройстве.',
  'The pack could not be made: pictures or 3D models could not be read from this browser.':
    'Не удалось собрать пакет: картинки или 3D-модели не читаются в этом браузере.',
  'This problem has no automatic repair. Move or change the pieces yourself.':
    'У этой проблемы нет автоматического исправления. Передвиньте или измените изделия сами.',
  'Checks: {n|# problem|# problems}': 'Проверки: {n|# проблема|# проблемы|# проблем}',
  'Checks: {n} to check': 'Проверки: проверить {n}',
  'Tap a different point.': 'Коснитесь другой точки.',
  'Replace picture for the floor': 'Заменить картинку пола',
  'The prepared picture was not applied because another project is open.':
    'Подготовленная картинка не применена: открыт другой проект.',
  'The prepared picture was not applied because the floor background changed.':
    'Подготовленная картинка не применена: фон пола изменился.',
  'Turn ↺': 'Повернуть ↺',
  'Turn ↻': 'Повернуть ↻',
  'Add a piece to the project': 'Добавить изделие в проект',
  'Edit {name}': 'Изменить {name}',
  '{shape} · {w} × {d} × {h} mm': '{shape} · {w} × {d} × {h} мм',
  'Drawn wall by wall · {h} mm high': 'Нарисована по стенам · высота {h} мм',
  '{w|# wall|# walls} · {n|# item|# items}':
    '{w|# стена|# стены|# стен} · {n|# элемент|# элемента|# элементов}',
  'History · {n|# version|# versions}': 'История · {n|# версия|# версии|# версий}',
  '{n|# more is off|# more are off}': 'Ещё {n|# недоступно|# недоступны|# недоступно}',
  // The turn handle (ADR-169).
  'Turn {name}': 'Повернуть {name}',
  '{deg}°': '{deg}°',
  'Drag to turn to any degree; Shift steps by 15°. Pieces at an angle do not join runs or snap side by side.':
    'Тяните, чтобы повернуть на любой градус; Shift шагает по 15°. Изделия под углом не входят в ряды и не примагничиваются боком.',
  'Kept the project’s {names}; the inserted pieces follow it.':
    'Сохранена переменная проекта {names}; вставленные изделия следуют ей.',
  // Turn and per-size locks (ADR-171).
  'Invalid item turn lock': 'Недопустимая блокировка поворота изделия',
  'Invalid item boards lock': 'Недопустимая блокировка плит изделия',
  'Invalid item construction lock': 'Недопустимая блокировка конструкции изделия',
  'Board and construction locks need project schemaVersion {v}':
    'Блокировкам плит и конструкции нужна версия проекта schemaVersion {v}',
  'Boards locked — unlock to change': 'Плиты заблокированы — разблокируйте, чтобы изменить',
  'Construction locked — unlock to change':
    'Конструкция заблокирована — разблокируйте, чтобы изменить',
  'Lock boards': 'Заблокировать плиты',
  'Versions of deleted projects ({n})': 'Версии удалённых проектов ({n})',
  'Restore as a new project': 'Восстановить как новый проект',
  '{name} (restored)': '{name} (восстановлен)',
  'Unlock boards': 'Разблокировать плиты',
  'Lock construction': 'Заблокировать конструкцию',
  'Unlock construction': 'Разблокировать конструкцию',
  'Invalid item size locks': 'Недопустимые блокировки размеров изделия',
  'Turn and size locks need project schemaVersion {v}':
    'Для блокировок поворота и размеров нужна версия схемы проекта {v}',
  'Turn locked — unlock to turn': 'Поворот закреплён — снимите, чтобы повернуть',
  '{name} has its turn locked — unlock it to turn it.':
    '{name}: поворот закреплён — снимите блокировку, чтобы повернуть.',
  '{name} has its {axes} locked — unlock it to change it.':
    '{name}: закреплены {axes} — снимите блокировку, чтобы изменить.',
  width: 'ширина',
  '{list} and {last}': '{list} и {last}',
  '{axes} locked — unlock to change': 'Закреплено: {axes} — снимите, чтобы изменить',
  'Lock turn: {what}': 'Закрепить поворот: {what}',
  'Unlock turn: {what}': 'Снять блокировку поворота: {what}',
  'Lock size: {what}': 'Закрепить размер: {what}',
  'Unlock size: {what}': 'Снять блокировку размера: {what}',
  'Let the piece be turned again': 'Снова разрешить поворот изделия',
  'Keep its turn: nothing turns or mirrors it; it still moves':
    'Сохранять поворот: ничто не поворачивает и не отражает его; перемещать можно',
  'Unlock turn': 'Снять блокировку поворота',
  'Lock turn': 'Закрепить поворот',
  'Unlock {axis}': 'Снять блокировку: {axis}',
  'Lock {axis}': 'Закрепить: {axis}',
  'Let this size change again': 'Снова разрешить менять этот размер',
  'Keep this one size; the other two still change':
    'Сохранять только этот размер; два других меняются',
  'place@@lock': 'место',
  'turn@@lock': 'поворот',
  'size@@lock': 'размер',
  'Locked: {what}': 'Закреплено: {what}',
  '{name}: {field} keeps its value — it follows “{expr}”, but that size is locked.':
    '{name}: {field} сохраняет значение — поле следует «{expr}», но этот размер закреплён.',
  // Fill the room (ADR-173).
  'The room needs at least three walls.': 'У комнаты должно быть не меньше трёх стен.',
  'Tick at least one wall to fill.': 'Отметьте хотя бы одну стену для заполнения.',
  'A ticked wall is not a wall of this room.': 'Отмеченная стена не является стеной этой комнаты.',
  'Wall {n} has no stretch of {min} mm or more to fill.':
    'На стене {n} нет участка длиной от {min} мм для заполнения.',
  'Nothing fits: every wall is too short or blocked.':
    'Ничего не помещается: все стены слишком короткие или заняты.',
  'No mix fits the {w} mm stretch of wall {n} within the width range.':
    'Ни один набор не помещается на участок {w} мм стены {n} в заданном диапазоне ширин.',
  'Wall {n}: {s}': 'Стена {n}: {s}',
  'Corner cabinets only': 'Только угловые шкафы',
  'No mix fits beside the pieces already in this project. Untick the walls that are already filled.':
    'Ни один набор не помещается рядом с изделиями, уже стоящими в этом проекте. Снимите отметки со стен, которые уже заполнены.',
  'Every mix tried had a problem in the room ({n} tried); change the walls or the width range.':
    'У каждого проверенного набора была проблема в комнате (проверено {n}); измените стены или диапазон ширин.',
  'No mix could be built.': 'Не удалось построить ни одного набора.',
  'Room {w} × {d}': 'Комната {w} × {d}',
  // ADR-207: connection kinds, against the wall, assembly step editing, linking identical pieces.
  'side by side': 'рядом',
  'in the corner': 'в углу',
  stacked: 'друг над другом',
  'against wall {n}': 'у стены {n}',
  '{name} ({kind})': '{name} ({kind})',
  '{a} and {b} do not meet in a corner.': '{a} и {b} не сходятся в углу.',
  '{a} and {b} are not one over the other.': '{a} и {b} не стоят друг над другом.',
  '{a} and {b} are not side by side, in a corner or one over the other.':
    '{a} и {b} не стоят рядом, в углу или друг над другом.',
  'A wall connection holds one piece.': 'Соединение со стеной относится к одному изделию.',
  'The room has no wall {n}.': 'В комнате нет стены {n}.',
  '{name} is turned at an angle.': '{name} повёрнуто под углом.',
  'The back of {name} does not face wall {n}.': 'Задняя сторона {name} не обращена к стене {n}.',
  'The back of {name} is not against wall {n}.': 'Задняя сторона {name} не прилегает к стене {n}.',
  '{name} reaches past the end of wall {n}.': '{name} выходит за конец стены {n}.',
  'Draw the room first: a piece goes against its walls.':
    'Сначала нарисуйте комнату: изделие ставится к её стенам.',
  'The back of {name} is not against a wall.': 'Задняя сторона {name} не прилегает к стене.',
  '{a} is connected against wall {n} but no longer joined: {reason}':
    '{a} соединено со стеной {n}, но больше не прилегает: {reason}',
  'Against the wall': 'У стены',
  'Off the wall': 'Не у стены',
  'About against the wall': 'Об установке у стены',
  'The piece stays against its wall: dragging it slides it along the wall. Alt while dragging or Move alone moves it away and takes it off the wall.':
    'Изделие остаётся у своей стены: при перетаскивании оно скользит вдоль стены. Alt при перетаскивании или «Двигать отдельно» отодвигает его и снимает со стены.',
  '{n|# wall connection was|# wall connections were} left out: this room has no such wall.':
    '{n|# соединение со стеной пропущено|# соединения со стеной пропущены|# соединений со стеной пропущено}: в этой комнате нет такой стены.',
  'Link identical pieces': 'Связать одинаковые изделия',
  'Link {n} identical pieces': 'Связать одинаковые изделия ({n})',
  'These pieces are the same; linked, a change to one changes them all.':
    'Эти изделия одинаковы; после связывания изменение одного меняет все.',
  'Move step up': 'Переместить шаг выше',
  'Move step down': 'Переместить шаг ниже',
  'Rename step': 'Переименовать шаг',
  'Merge with the next step': 'Объединить со следующим шагом',
  'Reset the steps': 'Сбросить шаги',
  'Edit this step': 'Изменить этот шаг',
  'Reset the steps of {name} to the generated order and titles?':
    'Вернуть шагам {name} созданный порядок и названия?',
  'Name of the step (empty: the generated title “{title}”)':
    'Название шага (пусто — созданное название «{title}»)',
  'Backrest end': 'Сторона спинки',
  'Side panel end': 'Сторона боковой панели',
  // ADR-211
  'About Select': 'О режиме «Выбор»',
  'With Select on, each tap adds or removes a piece; with a mouse, Shift, Ctrl or Cmd-click does the same.':
    'Когда «Выбор» включён, каждое касание добавляет или убирает изделие; мышью то же делает щелчок с Shift, Ctrl или Cmd.',
  ' A drag on empty space selects every piece it touches.':
    ' Протягивание по пустому месту выбирает все изделия, которых касается рамка.',
  // The connection ticks on the plan and the room front view, hidden from screen readers (ADR-224).
  'Connection ticks': 'Отметки соединений',
  'Move a wall by a whole number of mm.': 'Сдвигайте стену на целое число мм.',
  'A wall cannot move past the other walls.': 'Стену нельзя переместить за другие стены.',
  '{name} would be left before the start of its wall. Move it first.':
    '{name}: элемент оказался бы перед началом своей стены. Сначала передвиньте его.',
  'Split inside the wall: a whole number of mm above 0 and below {len}.':
    'Делите внутри стены: целое число мм больше 0 и меньше {len}.',
  '{name} is across that point. Move it or split elsewhere.':
    '«{name}» пересекает эту точку. Сдвиньте его или разделите в другом месте.',
  'Remove the picture on this wall first.': 'Сначала уберите картинку на этой стене.',
  'Only two walls in a straight line can be joined.':
    'Объединить можно только две стены на одной прямой.',
  'The two walls have different backgrounds. Make them the same first.':
    'У двух стен разный фон. Сначала сделайте его одинаковым.',
  'Wall {n} must be a whole number of mm above 0.':
    'Стена {n} должна быть целым числом мм больше 0.',
  'Outline of the typed walls': 'Контур введённых стен',
  'Type the walls': 'Ввести стены',
  'Type each wall as you measure it and say which way it turns. The last wall closes the room.':
    'Вводите каждую стену, как вы её измерили, и укажите, куда она поворачивает. Последняя стена замыкает комнату.',
  'Then turn': 'Затем поворот',
  'Add a wall': 'Добавить стену',
  'Remove the last wall': 'Убрать последнюю стену',
  'Wall {n} closes the room: {len} mm': 'Стена {n} замыкает комнату: {len} мм',
  'Make the room': 'Создать комнату',
  'Edit wall {n}': 'Изменить стену {n}',
  'Done editing wall {n}': 'Готово со стеной {n}',
  'Move by': 'Сдвинуть на',
  'Move in': 'Сдвинуть внутрь',
  'Move out': 'Сдвинуть наружу',
  'Split at (mm from the start)': 'Разделить на (мм от начала)',
  'Split the wall': 'Разделить стену',
  'Join with the next wall': 'Объединить со следующей стеной',
  'Move wall {n}': 'Сдвинуть стену {n}',
  'Drag to move the wall in 10 mm steps. Undo puts it back. Pieces and openings stay where they are.':
    'Тяните, чтобы сдвинуть стену шагом 10 мм. Отмена вернёт её. Изделия и проёмы остаются на месте.',
  'Wall {n} · {len} mm · moved {by} mm': 'Стена {n} · {len} мм · сдвинута на {by} мм',
  'Tap to edit wall {n}': 'Нажмите, чтобы изменить стену {n}',
  Split: 'Разделить',
  'Split at divider {n}: {a} left, {b} right':
    'Разделить по перегородке {n}: {a} слева, {b} справа',
  'Split at fixed shelf {n}: {a} top, {b} bottom':
    'Разделить по неподвижной полке {n}: {a} сверху, {b} снизу',
  'Split “{name}” into two pieces? The divider goes and each piece gets its own board there; the outside size stays the same. Undo brings the piece back.':
    'Разделить «{name}» на два изделия? Перегородка убирается, и у каждого изделия на её месте появляется своя плита; наружный размер не меняется. Отмена вернёт изделие.',
} satisfies Record<string, string>;
