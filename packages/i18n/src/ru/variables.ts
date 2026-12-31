/** Russian text for project variables and value sets (ADR-166, ADR-167). Key: the English text; value: the Russian text. */
export const ru_variables = {
  // features
  'Project variables and formulas': 'Переменные и формулы проекта',
  'Bind a size, a division or a position to a named value; change it once. Formula fields keep the full keyboard.':
    'Привяжите размер, деление или положение к именованному значению; меняйте его один раз. Поля формул открывают полную клавиатуру.',
  'Value sets': 'Наборы значений',
  'Duplicate every bound piece with other values, with the room; set 1’s run parts, run handles and sinks are copied onto each set and kept in step; save a set as a project.':
    'Дублируйте каждое привязанное изделие с другими значениями, вместе с комнатой; детали ряда, ручки ряда и мойки набора 1 копируются в каждый набор и остаются согласованными; сохраните набор как проект.',
  // validation
  'Invalid variables': 'Недопустимые переменные',
  'Variables need project schemaVersion {v}': 'Переменным нужна версия схемы проекта {v}',
  'Invalid variable': 'Недопустимая переменная',
  'Invalid value sets': 'Недопустимые наборы значений',
  'Value sets need project schemaVersion {v}': 'Наборам значений нужна версия схемы проекта {v}',
  'Invalid value set': 'Недопустимый набор значений',
  'Item {id}: unknown value set': 'Элемент {id}: неизвестный набор значений',
  'Invalid item bindings': 'Недопустимые привязки элемента',
  'Bindings need project schemaVersion {v}': 'Привязкам нужна версия схемы проекта {v}',
  'Invalid item value set': 'Недопустимый набор значений элемента',
  // sets
  'Set {n}': 'Набор {n}',
  '{project} — {set}': '{project} — {set}',
  // variables core
  'A variable needs a name.': 'Переменной нужно имя.',
  'A variable name is at most {n} characters.': 'Имя переменной — не более {n} символов.',
  'A variable name is letters, digits and spaces, starting with a letter.':
    'Имя переменной — буквы, цифры и пробелы, начиная с буквы.',
  'A variable named “{name}” already exists.': 'Переменная «{name}» уже есть.',
  'Unknown variable “{name}”.': 'Неизвестная переменная «{name}».',
  'Unexpected “{text}” in the formula.': 'Неожиданное «{text}» в формуле.',
  'The formula is empty.': 'Формула пуста.',
  'The formula ends too early.': 'Формула обрывается.',
  'A “(” is not closed.': 'Скобка «(» не закрыта.',
  'Division by zero.': 'Деление на ноль.',
  'The formula has no value.': 'У формулы нет значения.',
  '“{name}” refers to itself in a circle.': '«{name}» ссылается на себя по кругу.',
  '“{name}” depends on “{dep}”, which has a problem.':
    '«{name}» зависит от «{dep}», где есть проблема.',
  '{raw} → {n} mm': '{raw} → {n} мм',
  'Division {n}': 'Деление {n}',
  '{set}, variable “{name}”: {problem}': '{set}, переменная «{name}»: {problem}',
  'Variable “{name}”: {problem}': 'Переменная «{name}»: {problem}',
  '{name}, {field}: {problem}': '{name}, {field}: {problem}',
  '{name} has no {field} to bind.': 'У {name} нет поля «{field}» для привязки.',
  '{name}: {field} follows “{expr}”; unbind it to change it.':
    '{name}: {field} следует «{expr}»; отвяжите, чтобы изменить.',
  // store steps
  'Add variable {name}': 'Добавить переменную {name}',
  'Change variable': 'Изменить переменную',
  'Delete variable': 'Удалить переменную',
  Unbind: 'Отвязать',
  'Bind to variable': 'Привязать к переменной',
  'Add value set': 'Добавить набор значений',
  'Change value set': 'Изменить набор значений',
  'Remove value set': 'Удалить набор значений',
  // piece card
  '{set} of {name}': '{set}: копия «{name}»',
  Set: 'Набор',
  // bind button and sheet
  '{expr}: {problem}': '{expr}: {problem}',
  '{expr} = {n}': '{expr} = {n}',
  '{field} follows a variable; change or unbind':
    '{field} следует переменной; изменить или отвязать',
  'Bind {field} to a variable': 'Привязать {field} к переменной',
  'Bind to a variable': 'Привязать к переменной',
  'Bind {field}': 'Привязать {field}',
  'About binding': 'О привязке',
  'The field follows the variable or formula: change the variable in Settings › Variables and every bound piece follows. A non-whole result is rounded to the nearest mm.':
    'Поле следует переменной или формуле: измените переменную в Настройки › Переменные, и каждое привязанное изделие последует. Нецелый результат округляется до мм.',
  Bind: 'Привязать',
  Variable: 'Переменная',
  'No variables yet. Add them in Settings › Variables.':
    'Переменных пока нет. Добавьте их в Настройки › Переменные.',
  Formula: 'Формула',
  'e.g. bottom height + 18': 'например, высота низа + 18',
  '= {text}': '= {text}',
  // variables panel
  Variables: 'Переменные',
  'About variables': 'О переменных',
  'A named number or formula. Bind a piece’s width, height, depth, a division or its position to it with the ƒ button beside the field; change the variable and every bound piece follows.':
    'Именованное число или формула. Привяжите ширину, высоту, глубину, деление или положение изделия кнопкой ƒ рядом с полем; измените переменную, и каждое привязанное изделие последует.',
  'A variable needs a value or a formula.': 'Переменной нужно значение или формула.',
  'Delete “{name}”? Used by: {list}. They keep their current numbers.':
    'Удалить «{name}»? Её используют: {list}; они сохранят текущие числа.',
  'Delete “{name}”?': 'Удалить «{name}»?',
  'Name of {name}': 'Имя {name}',
  'Value of {name}': 'Значение {name}',
  'used by {n|# piece|# pieces}': 'используют {n|# изделие|# изделия|# изделий}',
  'not used': 'не используется',
  'New variable': 'Новая переменная',
  'e.g. bottom height': 'например, высота низа',
  'Value or formula': 'Значение или формула',
  'Add variable': 'Добавить переменную',
  // sets panel
  'Set 1 is the values above. Another set duplicates every bound piece with its own values, beside set 1.':
    'Набор 1 — значения выше. Другой набор дублирует каждое привязанное изделие со своими значениями, рядом с набором 1.',
  'Add set': 'Добавить набор',
  'Saved as “{name}”. Keep {set} in this project?':
    'Сохранено как «{name}». Оставить {set} в этом проекте?',
  Keep: 'Оставить',
  'Remove {set} and its {n|# piece|# pieces}?':
    'Удалить {set} и {n|# изделие|# изделия|# изделий}?',
  'Remove {set}?': 'Удалить {set}?',
  '{done} of {total} values set': 'Задано {done} из {total} значений',
  '{set}: value of {name}': '{set}: значение {name}',
  'Set origin from left': 'Начало набора слева',
  'Set origin from back': 'Начало набора от задней стены',
  'Set every value first': 'Сначала задайте все значения',
  'Save as separate project': 'Сохранить как отдельный проект',
  'Remove set': 'Удалить набор',
  'The set draws its pieces and can be saved once every value is set.':
    'Набор показывает изделия и может быть сохранён, когда заданы все значения.',
  'Saved as “{name}”.': 'Сохранено как «{name}».',
  '{set} is incomplete; its pieces keep their last values.':
    '{set} не завершён; его изделия сохраняют последние значения.',
  '{name}: Above floor follows “{expr}” but the piece stands on the floor or on a piece; set Placed to Anywhere or Wall.':
    '{name}: «Над полом» следует «{expr}», но изделие стоит на полу или на другом изделии; выберите «Где угодно» или «Стена».',
  'Edit the set-1 piece; this copy follows it.':
    'Редактируйте изделие набора 1; эта копия следует ему.',
  'A copy of the set-1 piece: replace or update that piece instead.':
    'Копия изделия набора 1: заменяйте или обновляйте то изделие.',
  'Go to it': 'Перейти к нему',
  'Select them': 'Выбрать их',
  'All variables and value sets…': 'Все переменные и наборы значений…',
  'A copy of the set-1 piece: change the size there.':
    'Копия изделия набора 1: меняйте размер там.',
  '{n} mm is outside {min}–{max} mm.': '{n} мм вне диапазона {min}–{max} мм.',
  '{name}, {field}: {problem} The field keeps {n} mm.':
    '{name}, {field}: {problem} Поле сохраняет {n} мм.',
  // formula functions (ADR-206)
  '“{name}” is the name of a formula function; pick another name.':
    '«{name}» — имя функции формулы; выберите другое имя.',
  '“{fn}” takes exactly {n|# value|# values}.':
    '«{fn}» принимает ровно {n|# значение|# значения|# значений}.',
  '“{fn}” takes at least {n|# value|# values}.':
    '«{fn}» принимает не меньше {n|# значения|# значений|# значений}.',
  '“{fn}” takes at most {n|# value|# values}.':
    '«{fn}» принимает не больше {n|# значения|# значений|# значений}.',
  'Formula functions': 'Функции в формулах',
  'min, max, floor, ceil and round in variables and bindings; values in a call are separated by a comma or a semicolon.':
    'min, max, floor, ceil и round в переменных и привязках; значения в вызове разделяются запятой или точкой с запятой.',
  '{problem} The field keeps {n} mm.': '{problem} Поле сохраняет {n} мм.',
  'No variables yet. Add them under Variables in this piece’s settings.':
    'Переменных пока нет. Добавьте их в разделе «Переменные» в настройках изделия.',
  '{n|# size|# sizes}': '{n|# размер|# размера|# размеров}',
  'used by {n|# size|# sizes}': 'используют {n|# размер|# размера|# размеров}',
  'Named numbers or formulas of this piece. Bind its width, height, depth or underside height to one with the ƒ button beside the field; they travel with the piece into projects and templates.':
    'Именованные числа или формулы этого изделия. Привяжите к ним ширину, высоту, глубину или высоту низа кнопкой ƒ рядом с полем; они переходят вместе с изделием в проекты и шаблоны.',
  // definition lists (ADR-307)
  'List {tag}': 'Список {tag}',
  'A definition list needs a name.': 'Списку определений нужно имя.',
  'A definition list name is at most {n} characters.':
    'Имя списка определений — не более {n} символов.',
  'A definition list named “{name}” already exists.': 'Список определений «{name}» уже существует.',
  '{list}, variable “{name}”: {problem}': '{list}, переменная «{name}»: {problem}',
  '{piece}, own value of “{name}”: {problem}': '{piece}, собственное значение «{name}»: {problem}',
  'Invalid definition lists': 'Недопустимые списки определений',
  'Definition lists need project schemaVersion {v}':
    'Спискам определений нужна версия схемы проекта {v}',
  'Invalid definition list': 'Недопустимый список определений',
  'Item {id}: invalid definition list link':
    'Элемент {id}: недопустимая ссылка на список определений',
  'Item {id}: unknown definition list': 'Элемент {id}: неизвестный список определений',
  'Item {id}: a value-set duplicate is not linked to a list':
    'Элемент {id}: дубликат набора значений не связывается со списком',
  'Add definition list': 'Добавить список определений',
  'Rename definition list': 'Переименовать список определений',
  'Change definition list value': 'Изменить значение списка определений',
  'Delete definition list': 'Удалить список определений',
  'Link to definition list': 'Связать со списком определений',
  'Unlink from definition list': 'Отвязать от списка определений',
  'Override list value': 'Своё значение вместо значения списка',
  'Use list value': 'Взять значение списка',
  'Definition lists': 'Списки определений',
  'About definition lists': 'О списках определений',
  'A list gives the variables and the project settings other values. Link a piece to a list in its card; a change to the list reaches every linked piece. An empty field keeps the project’s value.':
    'Список задаёт переменным и настройкам проекта другие значения. Свяжите изделие со списком в его карточке; изменение списка доходит до каждого связанного изделия. Пустое поле сохраняет значение проекта.',
  'Add list': 'Добавить список',
  '{setting}: the project’s. Pieces keep what they have.':
    '{setting}: как в проекте. Изделия сохраняют своё.',
  'Delete “{name}”? Used by: {list}. Their bound sizes go back to the project’s values.':
    'Удалить «{name}»? Его используют: {list}; их привязанные размеры вернутся к значениям проекта.',
  'Project’s': 'Как в проекте',
  '{name} in {list}': '{name} в {list}',
  'Own plinth height in this list': 'Своя высота цоколя в этом списке',
  'A value-set duplicate keeps its set’s values.':
    'Дубликат набора значений берёт значения своего набора.',
  'Definition list': 'Список определений',
  'Own value of {name}': 'Своё значение {name}',
  '(own)': '(своё)',
  '(from {list})': '(из {list})',
  '(from project)': '(из проекта)',
  'Follows list': 'Следует списку',
  'Follow list': 'Следовать списку',
} satisfies Record<string, string>;
