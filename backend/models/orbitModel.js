const mongoose = require('mongoose');

const orbitSchema = new mongoose.Schema({
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    receiverId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    pairKey: {
        type: String,
        default: undefined
    },
    status: {
        type: String,
        enum: ['pending', 'accepted', 'denied'],
        default: 'pending'
    },
    messageCount: {
        type: Number,
        default: 0
    },
    deniedAt: {
        type: Date,
        default: null
    }
}, { timestamps: true });

orbitSchema.statics.buildPairKey = function (firstId, secondId) {
    return [firstId.toString(), secondId.toString()].sort().join(':');
};

orbitSchema.pre('validate', function (next) {
    if (this.senderId && this.receiverId) {
        this.pairKey = this.constructor.buildPairKey(this.senderId, this.receiverId);
    }
    next();
});

orbitSchema.index(
    { pairKey: 1 },
    {
        unique: true,
        partialFilterExpression: {
            pairKey: { $type: 'string' },
            status: { $in: ['pending', 'accepted'] }
        }
    }
);

module.exports = mongoose.model('Orbit', orbitSchema);