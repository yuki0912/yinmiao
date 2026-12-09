const { Events } = require('discord.js');

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction) {
        if (!interaction.isButton()) return;
        if (!interaction.guild) return;

        // 已移除開單與關單頻道功能，僅保留頻道記錄模式
        if (interaction.customId === 'create_ticket' || interaction.customId === 'close_ticket') {
            return;
        }
    }
};