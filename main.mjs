const ID = "bard-college-despair";
const PACK = "world.bard-college-despair";
let installing = false;
const note = "<hr><p><strong>Ручной контроль:</strong> кости на целях, длительность и изменения чужих бросков учитываются игроком и мастером. Модуль не изменяет существ автоматически.</p>";
const features = [
  ["mortuary", "Умерщвление трупа", 3, null, null,
    "Вы знаете заговоры «Уход за умирающим» (Spare the Dying) и «Погребальный звон» (Toll the Dead). Они не учитываются в количестве известных заговоров барда. Добавьте версии 2024 из вашего компендиума вручную; используйте Харизму."],
  ["despair", "Глубокое Отчаяние", 3, "bonus", "lr",
    "Заменяет Бардовское вдохновение. Бонусным действием наложите на существо в пределах 60 футов одну Кость Отчаяния на 10 минут. На одной цели одновременно может быть не больше костей, чем ваш бонус мастерства. Число применений равно модификатору Харизмы (минимум 1); все восстанавливаются после продолжительного отдыха. Кость: к6, с 5-го уровня барда к8, с 10-го к10, с 15-го к12. Расход способности не равен числу оставшихся костей на целях."],
  ["torment", "Мучение", 3, "reaction", null,
    "Когда существо с вашей Костью Отчаяния совершает проверку характеристики, бросок атаки или спасбросок, реакцией потратьте одну его кость. Бросьте её и вычтите результат из броска цели. Удалите одну кость с цели вручную. Бросок доступен через макрос модуля."],
  ["nothingness", "Ничтожность", 3, "action", "sr",
    "Действием потратьте выбранное количество ваших Костей Отчаяния на одном существе. Бросьте эти кости: существо получает некротический урон, равный сумме. Одно применение за короткий или продолжительный отдых. Количество костей и нанесение урона контролируются вручную; используйте макрос для броска."],
  ["requiem", "Ужасная панихида", 6, "action", "sr",
    "Если текущие хиты существа не превышают максимальный результат броска одной Кости Отчаяния, которая сейчас наложена на него, действием заставьте его совершить спасбросок Телосложения против СЛ ваших заклинаний. При успехе ничего не происходит. При провале некротическая энергия притягивает его к земле и лишает сознания. Одно применение за короткий или продолжительный отдых. В исходнике не указаны длительность и условия пробуждения: определяет мастер. Это не автоматическое убийство. Расход кости текстом не указан."],
  ["doom", "Обречённая погибель", 6, "reaction", null,
    "Когда вы наносите некротический урон существу с вашей Костью Отчаяния, реакцией потратьте эту кость и добавьте свой модификатор Харизмы к наносимому урону. Удалите одну кость с цели и измените урон вручную."],
  ["guilt", "Чувство вины", 14, "action", "lr",
    "Действием на 1 минуту наполните Глубокое Отчаяние своей печалью. В течение этой минуты, когда существо получает Кость Отчаяния, оно также получает степень истощения. Когда наложенная кость используется, существо избавляется от этой степени и перестаёт страдать от полученной степени истощения. Одно применение за продолжительный отдых. Используйте правила истощения 2024. Мастер определяет взаимодействие нескольких костей; не снимайте истощение от других источников. Истощение автоматически не применяется и не снимается."]
];

function itemData([key, name, level, activation, recovery]) {
  const system = {
    description: {value: `<p>${features.find(f => f[0] === key)[5]}</p>${note}`},
    source: {custom: "Монстры Эдны — Коллегия Отчаяния; пользовательский материал", rules: "2024"},
    type: {value: "class"}, prerequisites: {level},
    activities: {}
  };
  if (recovery) system.uses = {
    spent: 0, max: key === "despair" ? "max(1, @abilities.cha.mod)" : "1",
    recovery: [{period: recovery, type: "recoverAll"}]
  };
  if (activation) system.activities.useDespair000001 = {
    _id: "useDespair000001", type: "utility", name,
    activation: {type: activation, value: 1, override: false},
    consumption: {targets: recovery ? [{type: "itemUses", value: "1", target: ""}] : [], scaling: {allowed: false}},
    duration: {value: key === "despair" ? "10" : key === "guilt" ? "1" : "", units: ["despair", "guilt"].includes(key) ? "minute" : "inst", concentration: false, override: false},
    range: {value: key === "despair" ? "60" : "", units: key === "despair" ? "ft" : "self", override: false}
  };
  return {name, type: "feat", img: "icons/svg/skull.svg", system, flags: {[ID]: {key}}};
}

async function install() {
  if (!game.user.isGM) throw new Error("Установка доступна только мастеру.");
  if (installing) return;
  installing = true;
  try {
    let pack = game.packs.get(PACK);
    if (!pack) pack = await foundry.documents.collections.CompendiumCollection.createCompendium({
      name: ID, label: "Бард — Коллегия Отчаяния", type: "Item"
    });
    if (pack.documentName !== "Item") throw new Error("Совпадение имени компендиума другого типа.");
    const locked = pack.locked;
    if (locked) await pack.configure({locked: false});
    try {
      const docs = await pack.getDocuments();
      const granted = [];
      for (const f of features) {
        let doc = docs.find(d => d.getFlag(ID, "key") === f[0]);
        if (!doc) doc = await Item.create(itemData(f), {pack: pack.collection});
        granted.push({doc, level: f[2]});
      }
      if (!docs.some(d => d.getFlag(ID, "key") === "subclass")) {
        const advancement = [3, 6, 14].map(level => ({
          _id: foundry.utils.randomID(), type: "ItemGrant", level, title: "Умения Коллегии Отчаяния",
          configuration: {items: granted.filter(g => g.level === level).map(g => ({uuid: g.doc.uuid, optional: false})), optional: false}, value: {}
        }));
        await Item.create({name: "Коллегия Отчаяния", type: "subclass", img: "icons/svg/skull.svg",
          flags: {[ID]: {key: "subclass"}}, system: {
            identifier: "college-of-despair", classIdentifier: "bard", advancement,
            description: {value: "<p>Адаптация для барда 2024 по пользовательскому материалу «Монстры Эдны». Умения на 3-м, 6-м и 14-м уровнях. Начальный размер Кости Отчаяния — к6; к8 с 5-го, к10 с 10-го, к12 с 15-го уровня барда.</p><p>Удалите или отключите использование обычного Бардовского вдохновения по согласованию с мастером. Модуль не удаляет способности персонажа и не переносит автоматически улучшения Бардовского вдохновения на Отчаяние. Два заговора добавьте вручную из доступного вам компендиума 2024.</p>"},
            source: {custom: "Монстры Эдны; локальная адаптация", rules: "2024"}
          }}, {pack: pack.collection});
      }
      if (!game.macros.some(m => m.getFlag(ID, "key") === "roll")) await Macro.create({
        name: "Коллегия Отчаяния — бросок костей", type: "script", img: "icons/svg/dice-target.svg",
        command: `await game.modules.get("${ID}").api.rollDice();`, flags: {[ID]: {key: "roll"}}, ownership: {default: 2}
      });
    } finally { if (locked) await pack.configure({locked: true}); }
    ui.notifications.info("Коллегия Отчаяния: компендиум и макрос готовы. Перетащите подкласс на барда.");
  } catch (error) {
    console.error(ID, error);
    ui.notifications.error(`Коллегия Отчаяния: ${error.message}`);
    throw error;
  } finally { installing = false; }
}

async function rollDice() {
  const controlled = canvas.tokens?.controlled ?? [];
  if (controlled.length > 1) return ui.notifications.warn("Выберите только токен барда.");
  const actor = controlled[0]?.actor ?? game.user.character;
  if (!actor?.isOwner) return ui.notifications.warn("Выберите принадлежащего вам барда.");
  const bard = actor.items.find(i => i.type === "class" && i.system.identifier === "bard");
  const level = Number(bard?.system.levels ?? 0);
  if (level < 3) return ui.notifications.warn("Нужен бард не ниже 3-го уровня.");
  const die = level >= 15 ? 12 : level >= 10 ? 10 : level >= 5 ? 8 : 6;
  const max = Number(actor.system.attributes.prof);
  const count = await foundry.applications.api.DialogV2.prompt({
    window: {title: "Кости Отчаяния"},
    content: `<p>Кость: к${die}. Для Мучения бросьте одну; для Ничтожности — выбранное число костей на цели. Макрос только бросает кости: расходы, урон и цель учитывайте вручную.</p><input name="count" type="number" min="1" max="${max}" value="1">`,
    ok: {label: "Бросить", callback: (event, button, dialog) => Number(dialog.element.querySelector('[name="count"]').value)},
    rejectClose: false
  });
  if (count === null || count === undefined) return;
  if (!Number.isInteger(count) || count < 1 || count > max) return ui.notifications.warn("Число костей должно быть от 1 до бонуса мастерства.");
  await new Roll(`${count}d${die}`).toMessage({speaker: ChatMessage.getSpeaker({actor}), flavor: "Кости Отчаяния — расход костей и результат применяются вручную"});
}

Hooks.once("init", () => {
  game.modules.get(ID).api = {install, rollDice};
  game.settings.register(ID, "install", {
    name: "Создать компендиум Коллегии Отчаяния",
    hint: "Мастер: включите флажок и сохраните настройки. Создаёт подкласс, 7 умений и макрос. Повторный запуск добавляет только отсутствующие записи, не перезаписывая ваши правки.",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: async value => {
      if (!value || !game.user.isGM) return;
      try { await install(); } finally { await game.settings.set(ID, "install", false); }
    }
  });
});
