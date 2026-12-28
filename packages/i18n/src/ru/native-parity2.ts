// ADR-326: texts of the phone app's piece settings, materials, variables and rules.
export const ru_native_parity2 = {
  'Part: {name}': 'Деталь: {name}',
  'Keep this part': 'Оставить эту деталь',
  'Boards and worktops, {n} mm first. The pick sets the name, thickness, sheet size and labels; grain and the look stay.':
    'Плиты и столешницы, сначала {n} мм. Выбор задаёт название, толщину, размер листа и пометки; волокно и вид остаются.',
  Locks: 'Блокировки',
  "Suggestions only: board and handle combinations from the app's board list and from your own projects.":
    'Только предложения: сочетания плит и ручек из списка плит приложения и из ваших проектов.',
  'A named number or formula. Bind a piece’s width, height, depth, a division or its position to it under the piece; change the variable and every bound piece follows.':
    'Число или формула с именем. Привяжите к нему ширину, высоту, глубину, деление или положение изделия под изделием; измените переменную, и все привязанные изделия изменятся.',
  'Compatibility rules used when snapping on the plan and in Checks. Warnings never block export.':
    'Правила совместимости, которые применяются при прилипании на плане и в проверках. Предупреждения никогда не блокируют экспорт.',
  'Saved as “{name}”. {set} is still in this project.':
    'Сохранено как «{name}». {set} остаётся в этом проекте.',
  'A list gives the variables and the project settings other values. Link a piece to a list under the piece; a change to the list reaches every linked piece. An empty field keeps the project’s value.':
    'Список задаёт другие значения переменным и настройкам проекта. Привяжите изделие к списку под изделием; изменение списка доходит до всех привязанных изделий. Пустое поле сохраняет значение проекта.',
  'Enter a colour as #rrggbb.': 'Введите цвет в виде #rrggbb.',
  'Remove the picture from {name}?': 'Убрать картинку у {name}?',
  'Shelves and doors': 'Полки и двери',
  'Material by part': 'Материал по деталям',
  'Keep {size}': 'Оставить {size}',
  'Back rake, degrees': 'Наклон спинки, градусы',
  'Remove the panel “{name}”?': 'Убрать панель «{name}»?',
  'Remove joint: {a} to {b}': 'Убрать соединение: {a} с {b}',
  'Remove the joint of {a} and {b}?': 'Убрать соединение {a} и {b}?',
  'Named numbers or formulas of this piece. Bind its sizes and divisions to them below; they travel with the piece into projects and templates.':
    'Числа и формулы с именами у этого изделия. Привяжите к ним его размеры и деления ниже; они переходят вместе с изделием в проекты и шаблоны.',
  'Fields that follow a variable': 'Поля, следующие за переменной',
  'Used by: {list}': 'Используется: {list}',
  'not bound': 'не привязано',
  'No variables yet. Add one first.': 'Переменных пока нет. Сначала добавьте одну.',
  'Use {name} for {field}': 'Взять {name} для поля «{field}»',
  'Formula for {field}': 'Формула для поля «{field}»',
  'Unbind {field}': 'Отвязать {field}',
  'left to right': 'слева направо',
  'bottom to top': 'снизу вверх',
  'This size follows a variable. Change the variable.':
    'Этот размер следует за переменной. Измените переменную.',
} as const;
