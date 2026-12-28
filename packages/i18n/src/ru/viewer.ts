/** Russian text for viewer (ADR-153). Key: the English text; value: the Russian text. */
export const ru_viewer = {
  'The picture could not be rendered. Try again, or pick a smaller size.':
    'Не удалось выполнить рендер. Попробуйте ещё раз или выберите меньший размер.',
  'Remove “{name}” from this project? Undo brings it back.':
    'Убрать «{name}» из этого проекта? «Отменить» вернёт изделие.',
  'Drawing a wall from the 3D model needs WebGL, which is not available here.':
    'Для рисования стены по 3D-модели нужен WebGL, он здесь недоступен.',
  'Nothing of the 3D model was drawn on this wall.':
    'На этой стене ничего из 3D-модели не нарисовано.',
  'The 3D model could not draw this wall.': 'Не удалось нарисовать эту стену по 3D-модели.',
  "Use the model's wall as background for {name}": 'Использовать стену модели как фон для {name}',
  'Drawing the wall…': 'Рисование стены…',
  "Use the model's wall as background": 'Использовать стену модели как фон',
  // Shared
  'Fill wall': 'Заполнить стену',
  'Make the picture cover the whole wall': 'Растянуть картинку на всю стену',
  'Wall {n}': 'Стена {n}',
  '{name} could not be saved on this device.': '{name} не удалось сохранить на этом устройстве.',

  // View switch and options (viewChoice.ts, ViewOptions.tsx)
  '3D preview is not available in this browser': '3D-просмотр недоступен в этом браузере',
  Options: 'Параметры',
  'View options': 'Параметры вида',

  // Render a picture (RenderDialog.tsx, pathtrace.ts)
  'Rendered picture': 'Готовая картинка',
  'Render again': 'Рендерить снова',
  Start: 'Начать',
  'Save PNG': 'Сохранить PNG',
  'Render a picture': 'Рендер картинки',
  'Rendering needs WebGL 2 on this device': 'Для рендера на этом устройстве нужен WebGL 2',
  'Renders what the 3D view shows, with realistic light. Best on a laptop; a phone may be slow. The picture stays on this device.':
    'Рендерит то, что показывает 3D-вид, с реалистичным светом. Лучше всего на ноутбуке; на телефоне может быть медленно. Картинка остаётся на этом устройстве.',
  'Rendering… {n} / {total} samples': 'Рендер… проходы: {n} / {total}',
  'Done: {n} samples': 'Готово: {n} {n|проход|прохода|проходов}',
  'Open the 3D view first.': 'Сначала откройте 3D-вид.',
  'The render failed.': 'Не удалось выполнить рендер.',

  // Straighten a wall photo (StraightenPhoto.tsx)
  'Bottom-left corner of the wall': 'Нижний левый угол стены',
  'Bottom-right corner of the wall': 'Нижний правый угол стены',
  'Top-right corner of the wall': 'Верхний правый угол стены',
  'Top-left corner of the wall': 'Верхний левый угол стены',
  'Bottom-left corner of the wall: drag, or use the arrow keys':
    'Нижний левый угол стены: перетащите или используйте клавиши со стрелками',
  'Bottom-right corner of the wall: drag, or use the arrow keys':
    'Нижний правый угол стены: перетащите или используйте клавиши со стрелками',
  'Top-right corner of the wall: drag, or use the arrow keys':
    'Верхний правый угол стены: перетащите или используйте клавиши со стрелками',
  'Top-left corner of the wall: drag, or use the arrow keys':
    'Верхний левый угол стены: перетащите или используйте клавиши со стрелками',
  'Straighten the photo on {wall}': 'Выровнять фото: {wall}',
  'Drag the four handles onto the corners of the wall in the photo, or tap a handle and then its new spot. The part inside is straightened to fill the wall picture.':
    'Перетащите четыре маркера на углы стены на фото или нажмите на маркер, а затем на его новое место. Часть внутри выпрямляется и заполняет картинку стены.',
  'Photo on {wall}': 'Фото: {wall}',
  "The corners cross or lie in a line. Put them on the wall's four corners in order.":
    'Углы пересекаются или лежат на одной линии. Поставьте их на четыре угла стены по порядку.',

  // Wall background (WallBackground.tsx)
  '{name} keeps its current background.': '{name} сохраняет текущий фон.',
  '{name} background': '{name}: фон',
  Colour: 'Цвет',
  Picture: 'Картинка',
  'Picture on {name}': 'Картинка: {name}',
  'The picture {file} is not on this device. Its average colour is shown; add the picture again to see it.':
    'Картинки {file} нет на этом устройстве. Показан её средний цвет; добавьте картинку снова, чтобы её увидеть.',
  'Covers: {rect}': 'Покрывает: {rect}',
  ' · straightened': ' · выровнено',
  'Straighten photo on {name}': 'Выровнять фото: {name}',
  'Straighten photo': 'Выровнять фото',
  'Move and stretch it on the wall in 3D with Adjust wall picture.':
    'Перемещайте и растягивайте её на стене в 3D с помощью «Настроить картинку стены».',

  // Fill a wall (WallFill.tsx)
  Wall: 'Стена',
  Suggestions: 'Варианты',
  Refine: 'Уточнить',
  'Mix: wall {wall} mm, {widths} mm': 'Набор: стена {wall} мм, {widths} мм',
  'Mix: {widths} mm': 'Набор: {widths} мм',
  'Wall: {w} mm': 'Стена: {w} мм',
  '…and {n} more in the project.': '…и ещё {n} в проекте.',
  'Use this mix': 'Выбрать этот набор',
  'The project could not be saved in this browser’s storage.':
    'Не удалось сохранить проект в хранилище этого браузера.',
  'Fill a wall steps': 'Шаги заполнения стены',
  'The space to fill, in mm. Pieces taller than the height are still suggested, with a warning.':
    'Пространство для заполнения, в мм. Изделия выше этой высоты тоже предлагаются, с предупреждением.',
  'Tall cabinet depth': 'Глубина высокого шкафа',
  'same as depth': 'как глубина',
  'Leave a field empty for any. The width range is your choice; shelves wider than the shelf-span guidance get a centre divider.':
    'Оставьте поле пустым — подойдёт любое значение. Диапазон ширины выбираете вы; полки шире рекомендуемого пролёта получают центральную перегородку.',
  any: 'любое',
  'At least, open shelf bases': 'Не меньше, открытых нижних шкафов с полками',
  'At least, drawer bases': 'Не меньше, нижних шкафов с ящиками',
  'At least, door bases': 'Не меньше, нижних шкафов с дверцами',
  off: 'выкл.',
  'Every door the same width; insides left empty to configure later.':
    'Все дверцы одной ширины; внутреннее наполнение остаётся пустым, чтобы настроить позже.',
  'Wall cabinet tops sit at the wall height.': 'Верх настенных шкафов — на высоте стены.',
  // ADR-204: Refine fields of Fill a wall and Fill the room.
  'Tall cabinet height': 'Высота пеналов',
  'Wall cabinet depth': 'Глубина настенных шкафов',

  Any: 'Любые',
  Always: 'Всегда',
  Never: 'Никогда',
  'Tall cabinets stand': 'Высокие шкафы стоят',
  Auto: 'Авто',
  'Both ends': 'По краям',
  'Suggested mixes': 'Предложенные наборы',
  '{width} mm wall · best {n}, each checked for problems':
    'Стена {width} мм · лучшие {n}, каждый проверен на проблемы',
  'Show suggestions': 'Показать варианты',
  'Suggest again': 'Предложить снова',

  // 3D models (Models3D.tsx)
  'Selected 3D model: {name}': 'Выбранная 3D-модель: {name}',
  'Selected 3D model': 'Выбранная 3D-модель',
  'About 3D models': 'О 3D-моделях',
  'Display only: never in the parts list, sheets, costs or shopping list. Its box is checked against the pieces and the room.':
    'Только для показа: никогда не попадает в список деталей, листы, стоимость или список покупок. Её габарит проверяется относительно изделий и комнаты.',
  'This 3D model is not on this device; it is drawn as a box.':
    'Этой 3D-модели нет на этом устройстве; она показана как коробка.',
  'Keep proportions': 'Сохранять пропорции',
  'About keep proportions': 'О сохранении пропорций',
  'Changing one side scales the other two with it.':
    'При изменении одной стороны две другие масштабируются вместе с ней.',
  'Each side changes on its own; the model stretches to fill its box.':
    'Каждая сторона меняется отдельно; модель растягивается по своему габариту.',
  'Reset size': 'Сбросить размер',
  Turn: 'Поворот',
  'Front faces': 'Лицевая сторона',
  'About front faces': 'О лицевой стороне',
  'The side of the model that is its front, if it came in facing the wrong way.':
    'Сторона модели, которая является её лицевой, если модель повёрнута не туда.',
  'From left': 'От левого края',
  'From back': 'От задней стены',
  'From floor': 'От пола',
  'The 3D view stopped: the graphics context was lost. It comes back by itself; if it does not, reload the page.':
    '3D-вид остановился: графический контекст потерян. Он восстановится сам; если нет, перезагрузите страницу.',
  'Height above floor': 'Высота над полом',
  'Remove “{name}” from this project?': 'Убрать «{name}» из этого проекта?',
  'Remove from project': 'Убрать из проекта',
  '3D models (display only)': '3D-модели (только показ)',
  'Imported {name}.': 'Импортировано: {name}.',
  "Delete “{name}” from this device's 3D models? It does not go to Recently deleted and cannot be undone.":
    'Удалить «{name}» из 3D-моделей этого устройства? Она не попадёт в «Недавно удалённые», отменить это нельзя.',
  'Deleted {name}.': 'Удалено: {name}.',
  '{name} is used by {list}; remove it there first.':
    '{name} используется в: {list}; сначала уберите её оттуда.',
  '{name} could not be deleted.': '{name} не удалось удалить.',
  'My 3D models': 'Мои 3D-модели',
  'About my 3D models': 'О моих 3D-моделях',
  'Appliances, sinks or decor from a .glb or .gltf file on this device, up to 30 MB and 500 000 triangles. Display only: never cut, priced or bought. Nothing is uploaded.':
    'Техника, мойки или декор из файла .glb или .gltf на этом устройстве, до 30 МБ и 500 000 треугольников. Только для показа: не раскраивается, не оценивается и не покупается. Ничего не загружается.',
  'Importing…': 'Импорт…',
  'Import 3D model': 'Импортировать 3D-модель',

  // Edit meshes (ui/MeshEditDialog.tsx)
  'Edit meshes': 'Править меши',
  'Edit the meshes of {name}': 'Править меши модели {name}',
  'Edit meshes: {name}': 'Правка мешей: {name}',
  'Node {n}': 'Узел {n}',
  'Move x': 'Сдвиг по x',
  'Move y': 'Сдвиг по y',
  'Move z': 'Сдвиг по z',
  'Scale x': 'Масштаб по x',
  'Scale y': 'Масштаб по y',
  'Scale z': 'Масштаб по z',
  'The 3D view needs WebGL, which is not available here. Pick a node from the list.':
    '3D-виду нужен WebGL, он здесь недоступен. Выберите узел в списке.',
  'Tap a mesh in the 3D view or a node in the list to pick it. Drag to look around.':
    'Нажмите на меш в 3D-виде или на узел в списке, чтобы выбрать его. Тяните, чтобы осмотреться.',
  'Nodes of the model': 'Узлы модели',
  'This model has no nodes to edit.': 'В этой модели нет узлов для правки.',
  'Edit the picked node': 'Правка выбранного узла',
  'Picked: {name}': 'Выбрано: {name}',
  'The 3D tool could not be loaded.': 'Не удалось загрузить 3D-инструмент.',
  'Nothing to apply.': 'Нечего применять.',
  'Download started: {name}.': 'Скачивание начато: {name}.',
  'Position: {x}, {y}, {z} mm': 'Положение: {x}, {y}, {z} мм',
  'Rotation (Euler, order YXZ): {x}°, {y}°, {z}°':
    'Поворот (углы Эйлера, порядок YXZ): {x}°, {y}°, {z}°',
  'Scale: {x}, {y}, {z}': 'Масштаб: {x}, {y}, {z}',
  'What you type is added to the node as it is now; leave a field empty to keep it.':
    'Введённое добавляется к узлу как он есть сейчас; пустое поле оставляет значение.',
  'Move is along the parent’s x, y, z axes; turn is about the node’s own vertical axis; scale is a factor along the node’s own axes.':
    'Сдвиг идёт по осям x, y, z родителя; поворот — вокруг собственной вертикальной оси узла; масштаб — коэффициент по собственным осям узла.',
  'The new file is written by three.js and may leave out parts of the model that three.js does not load, such as unknown extensions, animations and skins; what differs is listed after the download. The stored model and the original file are not changed.':
    'Новый файл записывает three.js, и в нём может не быть частей модели, которые three.js не загружает: неизвестных расширений, анимаций и скинов; отличия перечислены после скачивания. Сохранённая модель и исходный файл не меняются.',
  'Not the same as the original:': 'Отличия от оригинала:',
  'Animations are not exported ({n} left out).': 'Анимации не экспортируются (пропущено: {n}).',
  'Skins are not exported ({n} left out).': 'Скины не экспортируются (пропущено: {n}).',
  'The new file has {a} nodes; the original has {b}.':
    'В новом файле узлов: {a}; в оригинале: {b}.',
  'The new file has {a} meshes; the original has {b}.':
    'В новом файле мешей: {a}; в оригинале: {b}.',
  'Node names changed by three.js: {list}.': 'Имена узлов изменены three.js: {list}.',
  'Nothing is picked yet.': 'Пока ничего не выбрано.',
  'Download edited .glb': 'Скачать изменённый .glb',
  // Delete, hide and recolour a node (G-633)
  '(hidden)': '(скрыт)',
  'Hide node': 'Скрыть узел',
  'Show node': 'Показать узел',
  'Delete node': 'Удалить узел',
  'Deleted: {name}. Undo brings it back.': 'Удалено: {name}. «Отменить» вернёт его.',
  'A hidden or deleted node and the nodes inside it are left out of the new file; Undo brings them back.':
    'Скрытый или удалённый узел и узлы внутри него не попадают в новый файл; «Отменить» вернёт их.',
  'Base colour': 'Основной цвет',
  'Apply colour': 'Применить цвет',
  'Replace with panel': 'Заменить панелью',
  'Replaced with a panel': 'Заменено панелью',
  'Only a mesh can be replaced with a panel.': 'Панелью можно заменить только сетку.',
  'A skinned or instanced mesh cannot be replaced with a panel.':
    'Сетку со скелетом или экземплярами нельзя заменить панелью.',
  'This mesh has no size to replace with a panel.': 'У этой сетки нет размера для замены панелью.',
  'This node has no material colour to change.': 'У этого узла нет цвета материала для изменения.',
  'A colour must be written as #rrggbb, for example #c8a27a.':
    'Цвет записывается как #rrggbb, например #c8a27a.',
  'Deleted nodes left out: {n}.': 'Не включено удалённых узлов: {n}.',
  'Hidden nodes left out: {n}.': 'Не включено скрытых узлов: {n}.',
  'The edited file did not pass the check: {problem}':
    'Изменённый файл не прошёл проверку: {problem}',
  'The edited file could not be written. Try “Download edited .glb” again; if it fails again, close the editor and repeat the edit.':
    'Не удалось записать изменённый файл. Нажмите «Скачать изменённый .glb» ещё раз; если снова не получится, закройте редактор и повторите правку.',
  '{n} triangles': 'треугольников: {n}',
  '{name} (3D model), {w} by {d} mm': '{name} (3D-модель), {w} на {d} мм',
  '{name} (3D model), {w} wide, {h} high': '{name} (3D-модель), ширина {w}, высота {h}',

  // Model and picture files (persist/models.ts, persist/images.ts)
  '{name} is {size} MB; the limit is {limit} MB.': '{name}: {size} МБ; предел — {limit} МБ.',
  '{name} could not be read.': '{name} не удалось прочитать.',
  'The 3D reader could not be loaded; reload the app and try again.':
    'Не удалось загрузить модуль чтения 3D; перезагрузите приложение и попробуйте снова.',
  '{name} has no size to show.': 'У {name} нет размера для показа.',
  '{name} has {n} triangles; the limit is {limit}.': '{name}: {n} треугольников; предел — {limit}.',
  '{name} could not be read as a 3D model.': '{name} не удалось прочитать как 3D-модель.',
  'The 3D models in the file could not be read.': 'Не удалось прочитать 3D-модели в файле.',
  'a 3D model': '3D-модель',
  '{name} was skipped: it is not a valid 3D model entry.':
    '{name} пропущена: это неверная запись 3D-модели.',
  '{name} was skipped: {problem}': '{name} пропущена: {problem}',
  '{name} could not be read as a picture.': '{name} не удалось прочитать как картинку.',
  'This browser cannot prepare pictures.': 'Этот браузер не может подготовить картинки.',
  '{name} could not be prepared.': '{name} не удалось подготовить.',
  'The pictures in the file could not be read.': 'Не удалось прочитать картинки в файле.',
  'A picture was skipped: {problems}.': 'Картинка пропущена: {problems}.',
  'The picture {name} could not be saved on this device.':
    'Картинку {name} не удалось сохранить на этом устройстве.',

  // 3D view (Viewer3D.tsx, section.ts)
  Locked: 'Закреплено',
  'Place pieces in 3D': 'Расстановка изделий в 3D',
  'Turn off Exploded 3D to move pieces': 'Выключите разнесённый 3D-вид, чтобы перемещать изделия',
  'Tap pieces to add them to the selection or take them out':
    'Нажимайте на изделия, чтобы добавить их в выделение или убрать из него',
  'Drag a piece to move it; dragging empty space turns the view':
    'Перетащите изделие, чтобы переместить его; перетаскивание пустого места поворачивает вид',
  Move: 'Переместить',
  'Turn off Exploded 3D to adjust a wall picture':
    'Выключите разнесённый 3D-вид, чтобы настроить картинку стены',
  'Tap a wall with a picture, then drag the picture to shift it or its handles to stretch it':
    'Коснитесь стены с картинкой, затем перетащите картинку, чтобы сдвинуть её, или маркеры, чтобы растянуть',
  'Adjust wall picture': 'Настроить картинку стены',
  'Move walls': 'Двигать стены',
  'Turn off Exploded 3D to move walls': 'Выключите разнесённый 3D-вид, чтобы двигать стены',
  'Tap a wall to choose it, then drag it across the floor to move the wall. Pieces and openings stay where they are; problems show in the checks':
    'Коснитесь стены, чтобы выбрать её, затем перетащите по полу, чтобы сдвинуть стену. Изделия и проёмы остаются на месте; проблемы видны в проверках',
  'Tap a wall to choose it, then drag it.': 'Коснитесь стены, чтобы выбрать её, затем перетащите.',
  'Wall {n}: moved {by} mm · length {len} mm': 'Стена {n}: сдвиг {by} мм · длина {len} мм',
  'Wall {n}: length {len} mm. Drag it to move it.':
    'Стена {n}: длина {len} мм. Перетащите, чтобы сдвинуть.',
  'Snap within {n} mm to walls and neighbours; hold Alt to place freely':
    'Привязка в пределах {n} мм к стенам и соседям; удерживайте Alt для свободной расстановки',
  Snap: 'Привязка',
  'Turn 90° anticlockwise about its centre':
    'Повернуть на 90° против часовой стрелки вокруг центра',
  'Turn about its centre (R)': 'Повернуть вокруг центра (R)',
  'Turn 90° clockwise about its centre': 'Повернуть на 90° по часовой стрелке вокруг центра',
  'Turn about its centre (Shift+R)': 'Повернуть вокруг центра (Shift+R)',
  'Move to…': 'Переместить к…',
  'Show the room walls solid or see-through': 'Показать стены комнаты сплошными или прозрачными',
  'Solid walls': 'Сплошные стены',
  'Edit the room and its walls; the piece tools come back when it is off':
    'Изменить комнату и её стены; инструменты для предметов вернутся, когда режим выключен',
  'Resize width': 'Изменить ширину',
  'Resize height': 'Изменить высоту',
  'Resize depth': 'Изменить глубину',
  '{label}: drag': '{label}: перетащите',
  'Change height': 'Изменить высоту',
  'Turn: drag round the piece': 'Поворот: перетащите вокруг изделия',
  'Turn: drag round the piece, or press [ and ] (Shift: 15°)':
    'Поворот: перетащите вокруг изделия или нажимайте [ и ] (с Shift: 15°)',
  'Change height: drag up or down': 'Изменить высоту: перетащите вверх или вниз',
  ' — below the floor, it will not move': ' — ниже пола, не переместится',
  '{w} × {h} × {d} mm (W × H × D)': '{w} × {h} × {d} мм (Ш × В × Г)',
  'top-left corner': 'верхний левый угол',
  'top edge': 'верхний край',
  'top-right corner': 'верхний правый угол',
  'right edge': 'правый край',
  'bottom-right corner': 'нижний правый угол',
  'bottom edge': 'нижний край',
  'bottom-left corner': 'нижний левый угол',
  'left edge': 'левый край',
  'Stretch the picture: {handle}': 'Растянуть картинку: {handle}',
  'Stretch the picture: drag the {handle}': 'Растянуть картинку: перетащите {handle}',
  'Tap a wall with a picture to adjust it': 'Коснитесь стены с картинкой, чтобы настроить её',
  'Wall {n} picture: {rect}': 'Картинка стены {n}: {rect}',
  'From left {x} · From back {z} mm': 'От левого края {x} · От задней стены {z} мм',
  'Snaps: {list}': 'Привязка: {list}',
  'Alt held: placing freely.': 'Alt зажат: свободное размещение.',
  'Snap is off.': 'Привязка выключена.',
  // Fill the room (ADR-173).
  'Pick a room shape and type; get suggested mixes for every wall at once, then refine them.':
    'Выберите форму и тип комнаты; получите наборы сразу для всех стен, затем уточните их.',
  'Kitchen cabinets on every filled wall, with a corner cabinet at each inside corner.':
    'Кухонные шкафы вдоль каждой выбранной стены, с угловым шкафом в каждом внутреннем углу.',
  'Wardrobes on every filled wall; no corner cabinets, and corners stay clear so the doors open.':
    'Шкафы вдоль каждой выбранной стены; без угловых шкафов, углы остаются свободными, чтобы двери открывались.',
  'Bookcases on every filled wall and one desk; no corner cabinets.':
    'Книжные шкафы вдоль каждой выбранной стены и один письменный стол; без угловых шкафов.',
  Walls: 'Стены',
  'Fill the room steps': 'Шаги заполнения комнаты',
  'A ready shape and its sizes, in mm, with its doors, windows and other features.':
    'Готовая форма и её размеры в мм, с дверями, окнами и другими элементами.',
  // ADR-193: the room sizes checked on Next, the cabinet depths on the Walls step.
  'Cut width {a} mm must be less than the width, {w} mm.':
    'Ширина выреза {a} мм должна быть меньше ширины, {w} мм.',
  'Cut depth {b} mm must be less than the depth, {d} mm.':
    'Глубина выреза {b} мм должна быть меньше глубины, {d} мм.',
  'Cut offset {o} mm plus cut width {a} mm must be less than the width, {w} mm.':
    'Смещение выреза {o} мм плюс ширина выреза {a} мм должны быть меньше ширины, {w} мм.',
  Cabinets: 'Шкафы',
  Shape: 'Форма',
  Rectangle: 'Прямоугольник',
  L: 'Г',
  U: 'П',
  Alcove: 'Ниша',
  'Room height': 'Высота комнаты',
  'Cut width': 'Ширина выреза',
  'Cut depth': 'Глубина выреза',
  'Cut offset': 'Смещение выреза',
  'This project’s room, with its doors and windows. Tick the walls to fill.':
    'Комната этого проекта с её дверями и окнами. Отметьте стены для заполнения.',
  'Tick the walls to fill; every wall is ticked to start with.':
    'Отметьте стены для заполнения; вначале отмечены все.',
  'Walls to fill': 'Стены для заполнения',
  'Wall {n}, {len} mm': 'Стена {n}, {len} мм',
  'Leave a field empty for any. Applied to every ticked wall; shelves wider than the shelf-span guidance get a centre divider.':
    'Оставьте поле пустым для любого значения. Применяется к каждой отмеченной стене; полки шире рекомендованного пролёта получают центральную перегородку.',
  'Corner cabinet': 'Угловой шкаф',
  'Blind corner': 'Глухой угол',
  'L corner': 'Г-образный угол',
  'Suggested room mixes': 'Предложенные наборы для комнаты',
  '{n|# wall|# walls} · best {k}, each checked for problems':
    '{n|# стена|# стены|# стен} · лучшие {k}, каждый проверен на проблемы',
  'Room mix: {summary}': 'Набор для комнаты: {summary}',
  'Wall {n}: {w} mm': 'Стена {n}: {w} мм',
  '{summary} · {n|# corner cabinet|# corner cabinets}':
    '{summary} · {n|# угловой шкаф|# угловых шкафа|# угловых шкафов}',
  'Add this mix': 'Добавить этот набор',
  'Fill the room…': 'Заполнить комнату…',
  'every wall of this room at once': 'все стены этой комнаты сразу',
  'Type the walkway width to place an island.': 'Введите ширину прохода, чтобы поставить остров.',
  'The walkway width must be a whole number of mm above 0.':
    'Ширина прохода должна быть целым числом мм больше 0.',
  'The room is too small for an island with this walkway.':
    'Комната слишком мала для острова с таким проходом.',
  'Island: {summary}': 'Остров: {summary}',
  'Type the walkway width to place a peninsula.':
    'Введите ширину прохода, чтобы поставить полуостров.',
  'Choose an island or a peninsula, not both.': 'Выберите остров или полуостров, но не оба сразу.',
  'No run has a free end with space for a peninsula and this walkway. Untick the wall beside a run or type a smaller walkway.':
    'Ни у одного ряда нет свободного конца с местом для полуострова и такого прохода. Снимите отметку со стены рядом с рядом или введите меньшую ширину прохода.',
  'Peninsula: {summary}': 'Полуостров: {summary}',
  'Add a peninsula': 'Добавить полуостров',
  'Base cabinets square to the end of a wall’s run. The wall beside that end is not filled.':
    'Напольные шкафы под прямым углом к концу ряда у стены. Стена рядом с этим концом не заполняется.',
  'Your walkway around the peninsula: in front of it, behind it and past its end.':
    'Ваш проход вокруг полуострова — перед ним, за ним и у его конца.',
  'Estimate {total} {currency}': 'Оценка {total} {currency}',
  '{n|# line|# lines} without a price': '{n|# строка|# строки|# строк} без цены',
  'Budget ceiling': 'Предел бюджета',
  'Mixes whose estimate is above it are hidden.': 'Наборы с оценкой выше него скрыты.',
  Style: 'Стиль',
  'The budget ceiling is not an amount; it is not applied.':
    'Предел бюджета — не сумма; он не применён.',
  'Add an island': 'Добавить остров',
  'Walkway width': 'Ширина прохода',
  'Your walkway around the island, in front of it and behind it.':
    'Ваш проход вокруг острова — перед ним и за ним.',
  '{n|# mix|# mixes} over the budget hidden':
    '{n|# набор|# набора|# наборов} дороже бюджета скрыто',
  'No mix fits the budget; the cheapest is {total}.':
    'Ни один набор не укладывается в бюджет; самый дешёвый — {total}.',
  'Turn the view': 'Повернуть вид',
  'Turn the view left': 'Повернуть вид влево',
  'Turn the view right': 'Повернуть вид вправо',
  'Tilt the view up': 'Наклонить вид вверх',
  'Tilt the view down': 'Наклонить вид вниз',
  'Zoom in': 'Приблизить',
  'Zoom out': 'Отдалить',
  // Hide and isolate boards in 3D (boardView.tsx)
  'Hide board': 'Скрыть деталь',
  'Show only this board': 'Показать только эту деталь',
  'Show all boards': 'Показать все детали',

  // Measure in 3D (measure.tsx)
  Measure: 'Измерить',
  'Turn off Exploded 3D to measure': 'Выключите разнесённый 3D-вид, чтобы измерять',
  'Across {x} · Up {y} · Deep {z} · Direct {d} mm':
    'По ширине {x} · По высоте {y} · По глубине {z} · Напрямую {d} мм',
  'Add a piece to see it in 3D.': 'Добавьте изделие, чтобы увидеть его в 3D.',
  '3D view. Arrow keys turn it, plus and minus zoom':
    '3D-вид. Стрелки поворачивают, плюс и минус меняют масштаб',
} satisfies Record<string, string>;
