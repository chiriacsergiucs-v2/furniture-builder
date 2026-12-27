/** Russian text for the Android app's own layer (ADR-322). Key: the English text; value: the Russian text. */
export const ru_android = {
  // First-run hints
  'Two fingers zoom': 'Два пальца — масштаб',
  'Tap the drawing to select: each tap goes one space deeper. Hold for a list of what is there.':
    'Нажмите на чертёж, чтобы выбрать: каждое нажатие — на уровень глубже. Удерживайте, чтобы увидеть список того, что там есть.',
  'Two fingers zoom and move the drawing. Drag a divider to resize; a green + divides a space.':
    'Два пальца приближают и двигают чертёж. Тяните перегородку, чтобы изменить размер; зелёный + делит пространство.',
  'The row under the drawing changes the selection in exact steps. Raise the sheet for everything else.':
    'Строка под чертежом меняет выбранное точными шагами. Поднимите панель для всего остального.',
  // Files in and out
  'This phone could not print.': 'Не удалось напечатать с этого телефона.',
  'Save to this phone': 'Сохранить на телефон',
  'Send to another app': 'Отправить в другое приложение',
  'Open in another app': 'Открыть в другом приложении',
  '{name} could not be handed over.': 'Не удалось передать {name}.',
  'What the other app sent could not be opened.':
    'Не удалось открыть то, что прислало другое приложение.',
  '{name} is too large to open this way. Restore it in More › Saved data and backup, with Restore a .zip.':
    'Файл {name} слишком велик, чтобы открыть его так. Восстановите его: Ещё › Сохранённые данные и резервная копия, «Восстановить из .zip».',
  'Open {name}? It is saved on this device as a new copy.':
    'Открыть {name}? Он сохранится на этом устройстве как новая копия.',
  '{name} is too large to open.': 'Файл {name} слишком велик, чтобы открыть его.',
  'Restore from {name}? What is saved here stays; other items are added beside it.':
    'Восстановить из {name}? Сохранённое здесь останется; другие элементы добавятся рядом.',
  'Android cleared the saved work, but the app kept a copy of {n|# item|# items}. Bring it back?':
    'Android удалил сохранённую работу, но приложение сохранило копию: {n|# элемент|# элемента|# элементов}. Вернуть?',
  'Drop the copy for good? It cannot be brought back.':
    'Удалить копию навсегда? Вернуть её будет нельзя.',
  'Drop the copy': 'Удалить копию',
  'Keep the copy': 'Оставить копию',
  'Bring it back': 'Вернуть',
  'Start empty': 'Начать с пустого',
  // Back
  'Stop drawing the room? The corners tapped so far are dropped.':
    'Прекратить рисовать комнату? Уже отмеченные углы пропадут.',
  'Stop drawing': 'Прекратить',
  // The view row and its tools
  'Drawing on the screen': 'Чертёж на экране',
  'Show the whole drawing': 'Показать весь чертёж',
  'Leave full screen': 'Выйти из полного экрана',
  'Drawing tools': 'Инструменты чертежа',
  'Drawing tools: Look only is on': 'Инструменты чертежа: включён режим «Только просмотр»',
  'Drawing tools: Measure is on': 'Инструменты чертежа: включено измерение',
  'Drawing tools: Look only and Measure are on':
    'Инструменты чертежа: включены «Только просмотр» и измерение',
  Zoom: 'Масштаб',
  'Look only: one finger moves the drawing, nothing is edited':
    'Только просмотр: один палец двигает чертёж, ничего не меняется',
  'Measure between two points': 'Измерить между двумя точками',
  'Up one level': 'На уровень выше',
  'Select all pieces': 'Выбрать все изделия',
  'Leave this space': 'Выйти из этого пространства',
  'Keep the sheet on this space': 'Закрепить панель за этим пространством',
  'Let the sheet follow the selection': 'Панель следует за выбором',
  'Everything else: {look}': 'Всё остальное: {look}',
  'View in AR with the web app': 'Посмотреть в AR в веб-версии',
  'AR runs in the web version: the design opens there as a copy, without pictures and 3D models. Choose AR in its 3D view.':
    'AR работает в веб-версии: проект откроется там как копия, без картинок и 3D-моделей. Выберите AR в 3D-виде.',
  'The web version could not open this design: it may be too large for a link.':
    'Веб-версия не смогла открыть этот проект: возможно, он слишком велик для ссылки.',
  'What is here': 'Что здесь',
  'The copy of the saved work could not be brought back. It is kept; open the app again to retry.':
    'Не удалось вернуть копию сохранённых работ. Она сохранена; откройте приложение ещё раз, чтобы повторить.',
  'Look further left': 'Показать левее',
  'Look further right': 'Показать правее',
  'Look further up': 'Показать выше',
  'Look further down': 'Показать ниже',
  'Add a picture': 'Добавить изображение',
  'Take a photo': 'Сделать фото',
  'Choose a picture': 'Выбрать изображение',
  '{x} mm from the left, {z} mm from the back, {y} mm up, turned {deg}°':
    '{x} мм слева, {z} мм от задней стены, {y} мм от пола, поворот {deg}°',
  'This password link did not work. Ask for a new one.':
    'Эта ссылка для пароля не сработала. Запросите новую.',
  // Measuring
  'Tap the first point': 'Нажмите первую точку',
  'Tap the second point': 'Нажмите вторую точку',
  'Across {x} · Up {y} · Direct {d} mm': 'По ширине {x} · По высоте {y} · Напрямую {d} мм',
  'Across {x} · Deep {y} · Direct {d} mm': 'По ширине {x} · По глубине {y} · Напрямую {d} мм',
  // The row that adjusts the selection
  'Adjust the selection': 'Изменить выбранное',
  'Step: {mm} mm. Tap to change it': 'Шаг: {mm} мм. Нажмите, чтобы изменить',
  'Step: {mm} mm, {deg}°. Tap to change it': 'Шаг: {mm} мм, {deg}°. Нажмите, чтобы изменить',
  'Move left by {n} mm': 'Сдвинуть влево на {n} мм',
  'Move right by {n} mm': 'Сдвинуть вправо на {n} мм',
  'Move to the back by {n} mm': 'Сдвинуть назад на {n} мм',
  'Move to the front by {n} mm': 'Сдвинуть вперёд на {n} мм',
  'Raise by {n} mm': 'Поднять на {n} мм',
  'Lower by {n} mm': 'Опустить на {n} мм',
  '{mode}: up and down change the height on the wall':
    '{mode}: вверх и вниз меняют высоту на стене',
  'Turn left by {n}°': 'Повернуть влево на {n}°',
  'Turn right by {n}°': 'Повернуть вправо на {n}°',
  '{letters}: size changed: {name}. Tap for the next one':
    '{letters}: меняется размер: {name}. Нажмите для следующего',
  '{label}: smaller by {n} mm': '{label}: меньше на {n} мм',
  '{label}: larger by {n} mm': '{label}: больше на {n} мм',
  '{label}: enter {min} to {max} mm.': '{label}: введите от {min} до {max} мм.',
};
