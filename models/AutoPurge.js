const mongoose = require('mongoose');

const autoPurgeSchema = new mongoose.Schema({
    guildId: { type: String, required: true, index: true },
    guildName: { type: String, default: '', index: true },
    channelId: { type: String, required: true, unique: true },
    days: { type: Number, default: 7 },
    ignorePinned: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('AutoPurge', autoPurgeSchema);