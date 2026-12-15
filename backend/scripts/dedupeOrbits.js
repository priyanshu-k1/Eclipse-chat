require('dotenv').config();
const mongoose = require('mongoose');
const Orbit = require('../models/orbitModel');
const User = require('../models/userModel');

const run = async () => {
    await mongoose.connect(process.env.MONGO_URI);

    const orbits = await Orbit.find({ status: { $in: ['pending', 'accepted'] } }).sort({ createdAt: 1 });

    const groups = new Map();
    orbits.forEach(orbit => {
        const key = Orbit.buildPairKey(orbit.senderId, orbit.receiverId);
        if (!groups.has(key)) {
            groups.set(key, []);
        }
        groups.get(key).push(orbit);
    });

    let removed = 0;

    for (const [key, group] of groups) {
        const acceptedOrbits = group.filter(orbit => orbit.status === 'accepted');
        const candidates = acceptedOrbits.length ? acceptedOrbits : group;
        const keeper = candidates.reduce(
            (best, orbit) => (orbit.messageCount > best.messageCount ? orbit : best),
            candidates[0]
        );

        const extras = group.filter(orbit => orbit._id.toString() !== keeper._id.toString());
        if (extras.length) {
            await Orbit.deleteMany({ _id: { $in: extras.map(orbit => orbit._id) } });
            removed += extras.length;
        }

        await Orbit.updateOne({ _id: keeper._id }, { $set: { pairKey: key } });

        if (keeper.status === 'accepted') {
            await User.findByIdAndUpdate(keeper.senderId, { $addToSet: { friends: keeper.receiverId } });
            await User.findByIdAndUpdate(keeper.receiverId, { $addToSet: { friends: keeper.senderId } });
        }
    }

    await Orbit.syncIndexes();

    console.log(`Removed ${removed} duplicate orbits`);
    await mongoose.disconnect();
};

run().catch(error => {
    console.error(error);
    process.exit(1);
});