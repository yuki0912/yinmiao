const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
    guildId: { type: String, required: true, unique: true, index: true },
    guildName: { type: String, required: true, default: '' },
    channelId: { type: String, default: null },
    messageId: { type: String, default: null },
    title: { type: String, default: '📩 聯絡支援 / 建立工單' },
    description: {
        type: String,
        default: '如果你需要管理員協助、舉報玩家或提出建議，請點擊下方按鈕喵！\n\n點擊後，銀喵會為你開一個專屬的私密頻道。'
    },
    footer: { type: String, default: '銀喵 YinMiao 工單系統' },
    color: { type: String, default: '#FFC8DD' },
    buttonLabel: { type: String, default: '建立工單' }
}, { timestamps: true });

module.exports = mongoose.models.Ticket || mongoose.model('Ticket', ticketSchema);