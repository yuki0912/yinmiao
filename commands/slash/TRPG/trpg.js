const {
    SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle
} = require('discord.js');
const TRPG = require('../../../models/TRPG');
const Monster = require('../../../models/TRPGMonster');

const RACES = {
    human: ['人類', '👤', { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, 8],
    elf: ['精靈', '🧝', { str: 0, dex: 2, con: 0, int: 1, wis: 1, cha: 0 }, 6],
    dwarf: ['矮人', '⛏️', { str: 1, dex: 0, con: 2, int: 0, wis: 1, cha: 0 }, 11],
    orc: ['半獸人', '👹', { str: 2, dex: 0, con: 2, int: 0, wis: 0, cha: 0 }, 12],
    dragonborn: ['龍裔', '🐉', { str: 2, dex: 0, con: 1, int: 0, wis: 0, cha: 1 }, 10],
    tiefling: ['提夫林', '😈', { str: 0, dex: 0, con: 0, int: 2, wis: 0, cha: 2 }, 7]
};
const CLASSES = {
    warrior: ['戰士', '⚔️', '長劍', '強力斬擊', 'STR', '1d8', 12],
    mage: ['法師', '🔮', '法杖', '奧術飛彈', 'INT', '1d10', 7],
    rogue: ['盜賊', '🗡️', '匕首', '背刺', 'DEX', '1d6', 8],
    paladin: ['聖騎士', '🛡️', '聖劍', '神聖打擊', 'CHA', '1d8', 11],
    ranger: ['遊俠', '🏹', '長弓', '精準射擊', 'DEX', '1d8', 9],
    cleric: ['牧師', '✨', '權杖', '治癒祈禱', 'WIS', '1d6', 9]
};
const STATS = { str: '力量', dex: '敏捷', con: '體質', int: '智力', wis: '感知', cha: '魅力' };
const MONSTERS = [
    ['goblin', '哥布林', '👺', '弱小但狡猾的森林怪物。', 18, 11, 3, '1d6+1', 35, 20, 1, ['撕咬'], ['破舊短劍']],
    ['skeleton', '骷髏兵', '💀', '死而復生的戰士。', 24, 12, 4, '1d6+2', 45, 28, 2, ['骨刃'], ['骨劍']],
    ['wolf_alpha', '狼群首領', '🐺', '統領狼群的兇猛野獸。', 30, 13, 5, '1d8+2', 60, 40, 3, ['撲咬'], ['獸皮']],
    ['orc_warrior', '獸人戰士', '👹', '揮舞重斧的強大戰士。', 38, 14, 6, '1d10+2', 80, 55, 4, ['重斬'], ['獸人戰斧']],
    ['shadow_mage', '暗影法師', '🧙', '操縱暗影魔法的施法者。', 34, 15, 7, '1d8+3', 90, 70, 5, ['暗影箭'], ['暗影水晶']],
    ['young_dragon', '幼龍', '🐲', '尚未成年的巨龍，仍然極度危險。', 55, 16, 8, '2d8+2', 150, 120, 7, ['吐息'], ['龍鱗', '龍牙']]
];
const SKILLS = {
    power_strike: { name: '強力斬擊', emoji: '⚔️', stat: 'str', cost: 0, damage: '1d10+2', desc: '近戰重擊，造成額外傷害。' },
    backstab: { name: '背刺', emoji: '🗡️', stat: 'dex', cost: 0, damage: '2d6', desc: '高爆發的敏捷攻擊。' },
    precise_shot: { name: '精準射擊', emoji: '🏹', stat: 'dex', cost: 0, damage: '1d10+3', desc: '提高遠程命中與傷害。' },
    holy_strike: { name: '神聖打擊', emoji: '🛡️', stat: 'cha', cost: 5, damage: '2d8', desc: '消耗 MP 的神聖攻擊。' },
    arcane_missile: { name: '奧術飛彈', emoji: '🔮', stat: 'int', cost: 5, damage: '2d8', desc: '必中魔法飛彈。' },
    heal_prayer: { name: '治癒祈禱', emoji: '✨', stat: 'wis', cost: 5, damage: '1d8', desc: '恢復自身 HP。' }
};
const SHOP = {
    potion: { name: '治療藥水', type: 'consumable', price: 30, effect: 15, description: '恢復 15 HP。' },
    ether: { name: '魔力藥水', type: 'consumable', price: 35, effect: 10, description: '恢復 10 MP。' },
    iron_sword: { name: '鐵劍', type: 'weapon', price: 120, power: 2, slot: 'weapon', description: '裝備後近戰傷害 +2。' },
    steel_armor: { name: '鋼製護甲', type: 'armor', price: 180, power: 3, slot: 'armor', description: '裝備後 AC +3。' },
    lucky_ring: { name: '幸運戒指', type: 'accessory', price: 250, power: 1, slot: 'accessory', description: '裝備後全屬性檢定 +1。' }
};
const ACHIEVEMENTS = [
    ['first_blood', '⚔️ 初次勝利', '完成第一場戰鬥', 50, 25],
    ['rich', '💰 小富翁', '持有 500 金幣', 100, 100],
    ['level5', '🌟 冒險家', '達到 5 級', 200, 150],
    ['dragon_slayer', '🐲 屠龍者', '擊敗幼龍', 300, 300]
];

const d = n => Math.floor(Math.random() * n) + 1;
const mod = n => Math.floor((n - 10) / 2);
const signed = n => n >= 0 ? '+' + n : String(n);

function roll(expr) {
    const m = String(expr).trim().toLowerCase().match(/^(\d{1,2})d(\d{1,4})([+-]\d{1,4})?$/);
    if (!m) throw new Error('骰子格式必須是 1d20、2d6+3 等。');
    const count = +m[1], sides = +m[2], bonus = +(m[3] || 0);
    if (count < 1 || count > 20 || sides < 2 || sides > 1000) throw new Error('骰子最多 20 顆、每顆最多 1000 面。');
    const rolls = Array.from({ length: count }, () => d(sides));
    return { rolls, total: rolls.reduce((a, b) => a + b, 0) + bonus, bonus };
}
function statRoll() {
    const a = Array.from({ length: 4 }, () => d(6)).sort((a, b) => a - b);
    return { dice: a, total: a[1] + a[2] + a[3] };
}
function item(c, name) {
    return c.inventory.find(x => x.name === name);
}
function xpBar(c) {
    const max = c.getXpToNextLevel();
    const n = Math.max(0, Math.min(10, Math.round(Math.min(c.exp, max) / max * 10)));
    return '█'.repeat(n) + '░'.repeat(10 - n);
}
function getBaseClassDamage(className) {
    const found = Object.values(CLASSES).find(x => x[0] === className);
    return found ? found[5] : '1d6';
}
function getBaseAc(c) {
    return 10 + Math.max(0, c.getModifier('dex'));
}
function charEmbed(c, u, title) {
    const attrs = Object.entries(STATS).map(([k, v]) => `**${v} (${k.toUpperCase()})** ${c.attributes[k]} (${signed(c.getModifier(k))})`).join('\n');
    const bag = c.inventory.length ? c.inventory.map(x => `${x.name} ×${x.quantity}`).join('、') : '空';
    const done = new Set(c.achievements || []);
    const achText = ACHIEVEMENTS.map(a => `${done.has(a[0]) ? '🏆' : '🔒'} ${a[1]}`).join(' · ');

    return new EmbedBuilder()
        .setColor('#A855F7')
        .setTitle(title || `${c.class.emoji} ${c.name}`)
        .setDescription(`${c.race.emoji} **${c.race.name}** · ${c.class.emoji} **${c.class.name}** · Lv.${c.level}\nXP **${c.exp}/${c.getXpToNextLevel()}**\n${xpBar(c)}`)
        .addFields(
            { name: '❤️ 狀態', value: `**${c.hp}/${c.maxHp} HP** · **${c.mp}/${c.maxMp} MP**\n🛡️ AC **${c.ac}** · 💰 **${c.gold || 0}** 金幣`, inline: true },
            { name: '⚔️ 戰鬥', value: `${c.class.weapon || '徒手'} · ${c.class.damage || '1d6'}\n技能：${c.class.skill || '無'}\n戰績：${c.victories || 0}勝 / ${c.defeats || 0}敗`, inline: true },
            { name: '📊 屬性', value: attrs },
            { name: '🎒 裝備與背包', value: `武器：${c.equipment?.weapon || '無'}｜護甲：${c.equipment?.armor || '無'}｜飾品：${c.equipment?.accessory || '無'}\n背包：${bag}` },
            { name: '🏆 成就', value: achText }
        )
        .setThumbnail(u.displayAvatarURL({ size: 256 }))
        .setFooter({ text: `擁有者：${u.username}` })
        .setTimestamp();
}
async function findChar(i, name, userId = i.user.id) {
    const cs = await TRPG.find({ userId }).sort({ createdAt: 1 });
    if (!cs.length) throw new Error('找不到角色，請先使用 `/trpg create` 建立角色。');
    if (name) {
        const c = cs.find(x => x.name.toLowerCase() === name.toLowerCase());
        if (!c) throw new Error(`找不到角色「${name}」。`);
        return c;
    }
    return cs[0];
}
async function seedMonsters() {
    for (const x of MONSTERS) {
        await Monster.updateOne(
            { key: x[0] },
            { $set: { key: x[0], name: x[1], emoji: x[2], description: x[3], hp: x[4], ac: x[5], attack: x[6], damage: x[7], xp: x[8], gold: x[9], level: x[10], skills: x[11], loot: x[12] } },
            { upsert: true }
        );
    }
}
async function awardAchievements(c) {
    const checks = [];
    if ((c.victories || 0) >= 1) checks.push('first_blood');
    if ((c.gold || 0) >= 500) checks.push('rich');
    if (c.level >= 5) checks.push('level5');
    if (c.achievements.includes('__dragon_pending__')) {
        checks.push('dragon_slayer');
        c.achievements = c.achievements.filter(x => x !== '__dragon_pending__');
    }
    for (const key of checks) {
        if (c.achievements.includes(key)) continue;
        const a = ACHIEVEMENTS.find(x => x[0] === key);
        if (!a) continue;
        c.achievements.push(key);
        c.gold = (c.gold || 0) + a[4];
        c.exp = (c.exp || 0) + a[3];
    }
}

module.exports = {
    category: 'TRPG',
    data: new SlashCommandBuilder()
        .setName('trpg')
        .setDescription('🎲 精簡版 TRPG 冒險指令')
        .setDMPermission(false)
        .addSubcommand(s => s
            .setName('create')
            .setDescription('建立冒險角色')
            .addStringOption(o => o.setName('name').setDescription('角色名稱'))
            .addStringOption(o => o.setName('race').setDescription('種族').addChoices(...Object.entries(RACES).map(([v, x]) => ({ name: `${x[1]} ${x[0]}`, value: v }))))
            .addStringOption(o => o.setName('class').setDescription('職業').addChoices(...Object.entries(CLASSES).map(([v, x]) => ({ name: `${x[1]} ${x[0]}`, value: v }))))
        )
        .addSubcommand(s => s
            .setName('profile')
            .setDescription('查看角色卡、裝備、背包與成就')
            .addStringOption(o => o.setName('name').setDescription('角色名稱'))
            .addUserOption(o => o.setName('user').setDescription('查看其他玩家'))
        )
        .addSubcommand(s => s
            .setName('roll')
            .setDescription('擲骰子或進行屬性檢定')
            .addStringOption(o => o.setName('dice').setDescription('骰子算式，例如 1d20、2d6+3（做屬性檢定可不填）'))
            .addStringOption(o => o.setName('stat').setDescription('屬性檢定（D20 + 屬性修正）').addChoices(...Object.entries(STATS).map(([v, n]) => ({ name: `${n} (${v.toUpperCase()})`, value: v }))))
            .addIntegerOption(o => o.setName('dc').setDescription('檢定難度 DC（預設 10）').setMinValue(1).setMaxValue(40))
            .addStringOption(o => o.setName('name').setDescription('角色名稱'))
        )
        .addSubcommand(s => s
            .setName('battle')
            .setDescription('進入隨機遭遇戰')
            .addStringOption(o => o.setName('name').setDescription('角色名稱'))
        )
        .addSubcommand(s => s
            .setName('heal')
            .setDescription('喝治療藥水或完全休息')
            .addStringOption(o => o.setName('mode').setDescription('模式（預設喝藥水）').addChoices({ name: '🧪 喝治療藥水', value: 'potion' }, { name: '🛏️ 完全休息（回滿 HP/MP）', value: 'rest' }))
            .addStringOption(o => o.setName('name').setDescription('角色名稱'))
        )
        .addSubcommand(s => s
            .setName('shop')
            .setDescription('查看商店、購買或出售物品')
            .addStringOption(o => o.setName('action').setDescription('操作（預設查看商店）').addChoices({ name: '📋 查看商店', value: 'list' }, { name: '🛒 購買', value: 'buy' }, { name: '💰 出售', value: 'sell' }))
            .addStringOption(o => o.setName('item').setDescription('購買填商品代號（如 potion），出售填背包物品名稱'))
            .addIntegerOption(o => o.setName('quantity').setDescription('數量（預設 1）').setMinValue(1).setMaxValue(99))
            .addStringOption(o => o.setName('name').setDescription('角色名稱'))
        )
        .addSubcommand(s => s
            .setName('equip')
            .setDescription('裝備或卸下武器、護甲、飾品')
            .addStringOption(o => o.setName('item').setDescription('要裝備的背包物品名稱'))
            .addStringOption(o => o.setName('unequip').setDescription('要卸下的欄位').addChoices({ name: '武器', value: 'weapon' }, { name: '護甲', value: 'armor' }, { name: '飾品', value: 'accessory' }))
            .addStringOption(o => o.setName('name').setDescription('角色名稱'))
        ),

    async execute(i) {
        try {
            if (!i.guildId) return i.reply({ content: '❌ TRPG 只能在伺服器使用。', ephemeral: true });
            const sub = i.options.getSubcommand();
            if (sub === 'create') return handleCreate(i);
            if (sub === 'profile') return handleProfile(i);
            if (sub === 'roll') return handleRoll(i);
            if (sub === 'battle') return handleBattle(i);
            if (sub === 'heal') return handleHeal(i);
            if (sub === 'shop') return handleShop(i);
            if (sub === 'equip') return handleEquip(i);
        } catch (e) {
            const fn = i.replied || i.deferred ? 'followUp' : 'reply';
            return i[fn]({ content: `❌ ${e.message}`, ephemeral: true }).catch(() => null);
        }
    }
};

async function handleCreate(i) {
    const name = (i.options.getString('name') || `冒險者・${i.user.username}`).trim();
    const rk = i.options.getString('race') || Object.keys(RACES)[d(Object.keys(RACES).length) - 1];
    const ck = i.options.getString('class') || Object.keys(CLASSES)[d(Object.keys(CLASSES).length) - 1];
    if (name.length > 24) throw new Error('角色名稱最多 24 個字。');
    if (await TRPG.exists({ userId: i.user.id, name })) throw new Error('你已有同名角色。');

    const r = RACES[rk], c = CLASSES[ck], attrs = {}, details = [];
    for (const k of Object.keys(STATS)) {
        const x = statRoll();
        attrs[k] = Math.min(20, x.total + r[2][k]);
        details.push(`${STATS[k]} ${attrs[k]} [${x.dice.join(',')}]`);
    }
    const hp = c[6] + r[3] + Math.max(0, mod(attrs.con) * 2);
    const mp = 10 + Math.max(0, mod(attrs.int));

    const char = new TRPG({
        userId: i.user.id,
        guildId: i.guildId,
        name,
        race: { name: r[0], emoji: r[1] },
        class: { name: c[0], emoji: c[1], weapon: c[2], skill: c[3], proficiency: c[4], damage: c[5] },
        attributes: attrs,
        hp,
        maxHp: hp,
        mp,
        maxMp: mp,
        ac: 10 + Math.max(0, mod(attrs.dex)),
        gold: 100,
        inventory: [{ name: '治療藥水', type: 'consumable', quantity: 3, effect: 15, description: '恢復 15 HP。' }],
        skills: Object.keys(SKILLS).filter(k => SKILLS[k].name === c[3])
    });
    await char.save();

    const e = charEmbed(char, i.user, '✨ 角色建立成功');
    e.addFields({ name: '🎲 初始屬性', value: details.join('\n').slice(0, 1024) });
    return i.reply({ embeds: [e] });
}

async function handleProfile(i) {
    const u = i.options.getUser('user') || i.user;
    const c = await findChar(i, i.options.getString('name'), u.id);
    return i.reply({ embeds: [charEmbed(c, u)] });
}

async function handleRoll(i) {
    const expr = i.options.getString('dice');
    const stat = i.options.getString('stat');

    if (stat) {
        const c = await findChar(i, i.options.getString('name'));
        const dc = i.options.getInteger('dc') || 10;
        const r = d(20), m = c.getModifier(stat), total = r + m;
        const ok = r === 20 || (r !== 1 && total >= dc);
        return i.reply({
            embeds: [new EmbedBuilder()
                .setColor(ok ? '#22C55E' : '#EF4444')
                .setTitle(r === 20 ? '🌟 大成功！' : r === 1 ? '💥 大失敗！' : ok ? '✅ 檢定成功' : '❌ 檢定失敗')
                .setDescription(`**${c.name}** · ${STATS[stat]}\n🎲 ${r} ${signed(m)} = **${total}** · DC **${dc}**`)]
        });
    }

    if (!expr) throw new Error('請輸入 `dice`（例如 `1d20`）或選擇 `stat` 進行屬性檢定。');
    const x = roll(expr);
    return i.reply({
        embeds: [new EmbedBuilder()
            .setColor('#F59E0B')
            .setTitle('🎲 骰子結果')
            .setDescription(`${expr} → [${x.rolls.join(', ')}] = **${x.total}**`)]
    });
}

async function handleBattle(i) {
    const c = await findChar(i, i.options.getString('name'));
    if (c.hp <= 0) return i.reply({ content: '💀 角色倒下了，請先使用 `/trpg heal mode:完全休息`。', ephemeral: true });

    await seedMonsters();
    const docs = await Monster.find({});
    const m = docs[d(docs.length) - 1];
    const enemy = { ...m.toObject(), maxHp: m.hp };

    const view = extra => new EmbedBuilder()
        .setColor('#EF4444')
        .setTitle(`⚔️ ${enemy.emoji} ${enemy.name}`)
        .setDescription(`**${c.name}** Lv.${c.level}\n❤️ 你：**${c.hp}/${c.maxHp}** · 💧 MP **${c.mp}/${c.maxMp}**\n\n${enemy.emoji} **${enemy.name}**\n❤️ 敵人：**${enemy.hp}/${enemy.maxHp}** · 🛡️ AC ${enemy.ac}${extra ? '\n\n' + extra : ''}`);

    const row = () => [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('trpg_b_atk').setLabel('⚔️ 攻擊').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('trpg_b_skill').setLabel('✨ 技能').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('trpg_b_pot').setLabel('🧪 藥水').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('trpg_b_run').setLabel('🏃 逃跑').setStyle(ButtonStyle.Secondary)
    )];

    await i.reply({ embeds: [view()], components: row() });
    const msg = await i.fetchReply();
    const col = msg.createMessageComponentCollector({ time: 180000 });

    col.on('collect', async b => {
        if (b.user.id !== i.user.id) return b.reply({ content: '❌ 這場戰鬥不是你的。', ephemeral: true });
        try {
            let last = '';
            if (b.customId === 'trpg_b_run') {
                col.stop('flee');
                return b.update({ embeds: [new EmbedBuilder().setColor('#64748B').setTitle('🏃 逃跑成功').setDescription(`**${c.name}** 離開戰場。`)], components: [] });
            }
            if (b.customId === 'trpg_b_pot') {
                const p = item(c, '治療藥水');
                if (!p || p.quantity < 1) return b.reply({ content: '🧪 沒有治療藥水。', ephemeral: true });
                const n = Math.min(p.effect || 15, c.maxHp - c.hp);
                c.hp += n;
                p.quantity--;
                c.inventory = c.inventory.filter(x => x.quantity > 0);
                last = `🧪 恢復 ${n} HP。`;
            } else if (b.customId === 'trpg_b_skill') {
                const key = c.skills.find(k => SKILLS[k]);
                if (!key) return b.reply({ content: '❌ 角色沒有可用技能。', ephemeral: true });
                const sk = SKILLS[key];
                if (c.mp < sk.cost) return b.reply({ content: '💧 MP 不足。', ephemeral: true });
                c.mp -= sk.cost;
                if (key === 'heal_prayer') {
                    const n = roll(sk.damage).total + c.getModifier(sk.stat);
                    c.hp = Math.min(c.maxHp, c.hp + n);
                    last = `✨ 治癒祈禱恢復 ${n} HP。`;
                } else {
                    const ar = d(20) + c.getModifier(sk.stat);
                    if (ar >= enemy.ac || key === 'arcane_missile') {
                        const dmg = roll(sk.damage).total + c.getModifier(sk.stat);
                        enemy.hp = Math.max(0, enemy.hp - dmg);
                        last = `${sk.emoji} ${sk.name} 命中，造成 **${dmg}** 傷害。`;
                    } else last = `❌ ${sk.name} 未命中。`;
                }
            } else {
                const ar = d(20) + c.getModifier(c.class.proficiency.toLowerCase());
                if (ar >= enemy.ac) {
                    const dmg = Math.max(1, roll(c.class.damage).total);
                    enemy.hp = Math.max(0, enemy.hp - dmg);
                    last = `⚔️ 命中造成 **${dmg}** 傷害。`;
                } else last = '❌ 攻擊未命中。';
            }

            if (enemy.hp <= 0) {
                c.victories = (c.victories || 0) + 1;
                c.exp = (c.exp || 0) + enemy.xp;
                c.gold = (c.gold || 0) + enemy.gold;
                c.inventory.push(...enemy.loot.map(name => ({ name, type: 'loot', quantity: 1, description: '戰利品' })));
                if (enemy.key === 'young_dragon') c.achievements.push('__dragon_pending__');
                if (c.exp >= c.getXpToNextLevel()) {
                    c.exp -= c.getXpToNextLevel();
                    c.level++;
                    c.maxHp += 5;
                    c.maxMp += 2;
                    c.hp = c.maxHp;
                    c.mp = c.maxMp;
                    last += '\n🎉 升級了！HP / MP 已補滿。';
                }
                await awardAchievements(c);
                await c.save();
                col.stop('win');
                return b.update({
                    embeds: [new EmbedBuilder().setColor('#F1C40F').setTitle('🏆 戰鬥勝利！').setDescription(`${last}\n⭐ +${enemy.xp} XP · 💰 +${enemy.gold} 金幣`)],
                    components: []
                });
            }

            const er = d(20) + enemy.attack;
            if (er >= c.ac) {
                const dmg = roll(enemy.damage).total;
                c.hp = Math.max(0, c.hp - dmg);
                last += `\n${enemy.emoji} 反擊造成 **${dmg}** 傷害。`;
            }

            if (c.hp <= 0) {
                c.defeats = (c.defeats || 0) + 1;
                await c.save();
                col.stop('dead');
                return b.update({
                    embeds: [new EmbedBuilder().setColor('#111827').setTitle('💀 角色倒下').setDescription(`${last}\n**${c.name}** 被擊倒了，請使用 \`/trpg heal mode:完全休息\`。`)],
                    components: []
                });
            }

            await c.save();
            return b.update({ embeds: [view(last)], components: row() });
        } catch (e) {
            return b.reply({ content: `❌ ${e.message}`, ephemeral: true }).catch(() => null);
        }
    });

    col.on('end', (_, reason) => {
        if (!['win', 'dead', 'flee'].includes(reason)) i.editReply({ components: [] }).catch(() => {});
    });
}

async function handleHeal(i) {
    const c = await findChar(i, i.options.getString('name'));
    const mode = i.options.getString('mode') || 'potion';

    if (mode === 'rest') {
        const oldHp = c.hp;
        c.hp = c.maxHp;
        c.mp = c.maxMp;
        c.lastRestAt = new Date();
        await c.save();
        return i.reply(`🛏️ **${c.name}** 完全休息，恢復 **${c.hp - oldHp} HP** 並補滿 **${c.maxMp} MP**。`);
    }

    const p = item(c, '治療藥水');
    if (c.hp >= c.maxHp) return i.reply({ content: '❤️ HP 已經是滿的了。', ephemeral: true });
    if (!p || p.quantity < 1) return i.reply({ content: '🧪 背包沒有治療藥水，可改用 `mode:完全休息` 或去商店購買。', ephemeral: true });

    const n = Math.min(p.effect || 15, c.maxHp - c.hp);
    c.hp += n;
    p.quantity--;
    c.inventory = c.inventory.filter(x => x.quantity > 0);
    await c.save();
    return i.reply(`🧪 **${c.name}** 使用治療藥水，恢復 **${n} HP**（剩餘 ${p.quantity} 瓶）。`);
}

async function handleShop(i) {
    const c = await findChar(i, i.options.getString('name'));
    const action = i.options.getString('action') || 'list';
    const q = i.options.getInteger('quantity') || 1;

    if (action === 'list') {
        return i.reply({
            embeds: [new EmbedBuilder()
                .setColor('#EAB308')
                .setTitle('💰 冒險者商店')
                .setDescription(Object.entries(SHOP).map(([k, x]) => `**${k}** · ${x.name} · 💰 ${x.price}\n${x.description}`).join('\n\n'))
                .setFooter({ text: `目前持有金幣：${c.gold || 0}` })]
        });
    }

    if (action === 'buy') {
        const key = i.options.getString('item');
        const it = SHOP[key];
        if (!it) throw new Error('找不到商品代號，請先用 `/trpg shop action:查看商店` 確認代號。');
        const total = it.price * q;
        if ((c.gold || 0) < total) throw new Error('金幣不足。');

        const old = item(c, it.name);
        if (old) old.quantity += q;
        else c.inventory.push({ name: it.name, type: it.type, quantity: q, effect: it.effect || 0, description: it.description, slot: it.slot || '', power: it.power || 0 });
        c.gold -= total;
        await awardAchievements(c);
        await c.save();
        return i.reply(`🛒 購買 **${it.name} ×${q}**，花費 **${total}** 金幣。`);
    }

    const name = i.options.getString('item');
    if (!name) throw new Error('請輸入要出售的背包物品名稱。');
    const it = item(c, name);
    if (!it || it.quantity < q) throw new Error('背包中的物品數量不足。');

    it.quantity -= q;
    const unitPrice = SHOP[Object.keys(SHOP).find(k => SHOP[k].name === name)]?.price || 10;
    const refund = Math.floor(unitPrice * q * 0.5);
    c.gold = (c.gold || 0) + refund;
    c.inventory = c.inventory.filter(x => x.quantity > 0);
    await awardAchievements(c);
    await c.save();
    return i.reply(`💰 出售 **${name} ×${q}**，獲得 **${refund}** 金幣。`);
}

async function handleEquip(i) {
    const c = await findChar(i, i.options.getString('name'));
    const unequipSlot = i.options.getString('unequip');
    const itemName = i.options.getString('item');

    if (unequipSlot) {
        c.equipment[unequipSlot] = '';
        if (unequipSlot === 'armor') c.ac = getBaseAc(c);
        if (unequipSlot === 'weapon') c.class.damage = getBaseClassDamage(c.class.name);
        await c.save();
        return i.reply(`📤 **${c.name}** 已卸下 ${unequipSlot} 裝備。`);
    }

    if (!itemName) {
        return i.reply({
            embeds: [new EmbedBuilder()
                .setColor('#38BDF8')
                .setTitle(`🎒 ${c.name} 的裝備欄`)
                .setDescription(`⚔️ 武器：${c.equipment?.weapon || '無'}\n🛡️ 護甲：${c.equipment?.armor || '無'}\n💍 飾品：${c.equipment?.accessory || '無'}`)]
        });
    }

    const it = c.inventory.find(x => x.name === itemName);
    if (!it) throw new Error('背包沒有這件物品。');
    if (!it.slot) throw new Error('這不是可裝備物品。');

    c.equipment[it.slot] = it.name;
    if (it.slot === 'armor') c.ac = getBaseAc(c) + (it.power || 0);
    if (it.slot === 'weapon') c.class.damage = `${getBaseClassDamage(c.class.name)}+${it.power || 0}`;
    await c.save();
    return i.reply(`🛡️ **${c.name}** 已裝備 **${it.name}**。`);
}
