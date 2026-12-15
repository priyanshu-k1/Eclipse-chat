const mongoose = require('mongoose');
const Orbit = require('../models/orbitModel');
const User = require('../models/userModel');
const { getOrbitIdByUserId } = require('../utils/connectionUtils');

const pairQuery = (firstId, secondId) => ({
    $or: [
        { senderId: firstId, receiverId: secondId },
        { senderId: secondId, receiverId: firstId }
    ]
});

const sendConnectionRequest = async (req, res) => {
    try {
        const senderId = req.user.id;
        const { receiverId } = req.body;

        if (!receiverId) {
            return res.status(400).json({ message: 'Receiver ID is required' });
        }

        if (!mongoose.Types.ObjectId.isValid(receiverId)) {
            return res.status(400).json({ message: 'Invalid receiver ID' });
        }

        if (senderId === receiverId.toString()) {
            return res.status(400).json({ message: 'You cannot send a request to yourself' });
        }

        const receiver = await User.findById(receiverId);
        if (!receiver) {
            return res.status(404).json({ message: 'User not found' });
        }

        const existingConnection = await Orbit.findOne({
            ...pairQuery(senderId, receiverId),
            status: 'accepted'
        });

        if (existingConnection) {
            return res.status(400).json({ message: 'Users are already connected' });
        }

        const existingPendingRequest = await Orbit.findOne({
            senderId,
            receiverId,
            status: 'pending'
        });

        if (existingPendingRequest) {
            return res.status(400).json({ message: 'Connection request already sent' });
        }

        const reversePendingRequest = await Orbit.findOne({
            senderId: receiverId,
            receiverId: senderId,
            status: 'pending'
        });

        if (reversePendingRequest) {
            return res.status(400).json({
                message: 'This user has already sent you a connection request. Please check your pending requests.'
            });
        }

        const newOrbit = new Orbit({
            senderId,
            receiverId,
            status: 'pending'
        });

        await newOrbit.save();

        res.status(201).json({
            message: 'Connection request sent successfully',
            orbit: {
                id: newOrbit._id,
                senderId,
                receiverId,
                status: newOrbit.status
            }
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: 'A connection or pending request already exists between you and this user. Please check your pending requests.'
            });
        }
        console.error('Error sending connection request:', error);
        res.status(500).json({ message: 'Error sending connection request', error: error.message });
    }
};

const acceptConnectionRequest = async (req, res) => {
    try {
        const userId = req.user.id;
        const { orbitId } = req.params;
        const orbit = await Orbit.findById(orbitId);
        if (!orbit) {
            return res.status(404).json({ message: 'Connection request not found' });
        }
        if (orbit.receiverId.toString() !== userId) {
            return res.status(403).json({ message: 'You are not authorized to accept this request' });
        }
        if (orbit.status !== 'pending') {
            return res.status(400).json({ message: 'Connection request is no longer pending' });
        }

        const acceptedOrbit = await Orbit.findOneAndUpdate(
            { _id: orbit._id, receiverId: userId, status: 'pending' },
            {
                $set: {
                    status: 'accepted',
                    pairKey: Orbit.buildPairKey(orbit.senderId, orbit.receiverId)
                }
            },
            { new: true }
        );

        if (!acceptedOrbit) {
            return res.status(400).json({ message: 'Connection request is no longer pending' });
        }

        await Orbit.deleteMany({
            _id: { $ne: acceptedOrbit._id },
            status: 'pending',
            ...pairQuery(acceptedOrbit.senderId, acceptedOrbit.receiverId)
        });

        await User.findByIdAndUpdate(
            acceptedOrbit.senderId,
            { $addToSet: { friends: acceptedOrbit.receiverId } }
        );
        await User.findByIdAndUpdate(
            acceptedOrbit.receiverId,
            { $addToSet: { friends: acceptedOrbit.senderId } }
        );

        res.status(200).json({
            message: 'Connection request accepted successfully',
            orbit: {
                id: acceptedOrbit._id,
                senderId: acceptedOrbit.senderId,
                receiverId: acceptedOrbit.receiverId,
                status: acceptedOrbit.status
            }
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: 'Users are already connected' });
        }
        console.error('Error accepting connection request:', error);
        res.status(500).json({ message: 'Error accepting connection request', error: error.message });
    }
};

const denyConnectionRequest = async (req, res) => {
    try {
        const userId = req.user.id;
        const { orbitId } = req.params;
        const orbit = await Orbit.findById(orbitId);
        if (!orbit) {
            return res.status(404).json({ message: 'Connection request not found' });
        }
        if (orbit.receiverId.toString() !== userId) {
            return res.status(403).json({ message: 'You are not authorized to deny this request' });
        }
        if (orbit.status !== 'pending') {
            return res.status(400).json({ message: 'Connection request is no longer pending' });
        }

        const deniedOrbit = await Orbit.findOneAndUpdate(
            { _id: orbit._id, receiverId: userId, status: 'pending' },
            { $set: { status: 'denied', deniedAt: new Date() } },
            { new: true }
        );

        if (!deniedOrbit) {
            return res.status(400).json({ message: 'Connection request is no longer pending' });
        }

        res.status(200).json({
            message: 'Connection request denied successfully',
            orbit: {
                id: deniedOrbit._id,
                senderId: deniedOrbit.senderId,
                receiverId: deniedOrbit.receiverId,
                status: deniedOrbit.status
            }
        });
    } catch (error) {
        console.error('Error denying connection request:', error);
        res.status(500).json({ message: 'Error denying connection request', error: error.message });
    }
};

const getUserOrbits = async (req, res) => {
    try {
        const userId = req.user.id;

        const orbits = await Orbit.find({
            $or: [
                { senderId: userId },
                { receiverId: userId }
            ],
            status: 'accepted'
        })
            .sort({ createdAt: 1 })
            .populate('senderId', 'username displayName avatar eclipseId')
            .populate('receiverId', 'username displayName avatar eclipseId');

        const uniqueConnections = new Map();

        orbits.forEach(orbit => {
            if (!orbit.senderId || !orbit.receiverId) {
                return;
            }

            const otherUser = orbit.senderId._id.toString() === userId
                ? orbit.receiverId
                : orbit.senderId;

            const otherUserId = otherUser._id.toString();

            if (uniqueConnections.has(otherUserId)) {
                return;
            }

            uniqueConnections.set(otherUserId, {
                id: orbit._id,
                user: {
                    id: otherUser._id,
                    username: otherUser.username,
                    displayName: otherUser.displayName,
                    avatar: otherUser.avatar,
                    eclipseId: otherUser.eclipseId
                },
                messageCount: orbit.messageCount,
                createdAt: orbit.createdAt
            });
        });

        res.status(200).json({
            message: 'Orbits retrieved successfully',
            orbits: Array.from(uniqueConnections.values())
        });
    } catch (error) {
        console.error('Error getting user orbits:', error);
        res.status(500).json({ message: 'Error getting user orbits', error: error.message });
    }
};

const cancelConnectionRequest = async (req, res) => {
    try {
        const userId = req.user.id;
        const { orbitId } = req.params;
        const orbit = await Orbit.findById(orbitId);
        if (!orbit) {
            return res.status(404).json({ message: 'Connection request not found' });
        }
        if (orbit.senderId.toString() !== userId) {
            return res.status(403).json({ message: 'You are not authorized to cancel this request' });
        }
        if (orbit.status !== 'pending') {
            return res.status(400).json({ message: 'Connection request is no longer pending' });
        }

        await Orbit.findOneAndDelete({ _id: orbit._id, senderId: userId, status: 'pending' });

        res.status(200).json({
            message: 'Connection request cancelled successfully'
        });
    } catch (error) {
        console.error('Error cancelling connection request:', error);
        res.status(500).json({ message: 'Error cancelling connection request', error: error.message });
    }
};

const checkRelationshipStatus = async (req, res) => {
    try {
        const userId = req.user.id;
        const { otherUserId } = req.params;

        if (userId === otherUserId) {
            return res.status(400).json({ message: 'Cannot check relationship with yourself' });
        }

        const currentUser = await User.findById(userId);
        if (currentUser.friends.includes(otherUserId)) {
            return res.status(200).json({ status: 'friends' });
        }

        const existingOrbit = await Orbit.findOne({
            ...pairQuery(userId, otherUserId),
            status: 'pending'
        });

        if (existingOrbit) {
            if (existingOrbit.senderId.toString() === userId) {
                return res.status(200).json({ status: 'pending_sent' });
            }
            return res.status(200).json({ status: 'pending_received' });
        }

        return res.status(200).json({ status: 'none' });
    } catch (error) {
        console.error('Error checking relationship status:', error);
        res.status(500).json({ message: 'Error checking relationship status', error: error.message });
    }
};

const getDeniedList = async (req, res) => {
    try {
        const userId = req.user.id;
        const deniedOrbits = await Orbit.find({
            senderId: userId,
            status: 'denied'
        }).populate('receiverId', 'username displayName avatar eclipseId');

        const deniedUsers = deniedOrbits
            .filter(orbit => orbit.receiverId)
            .map(orbit => ({
                id: orbit.receiverId._id,
                username: orbit.receiverId.username,
                displayName: orbit.receiverId.displayName,
                avatar: orbit.receiverId.avatar,
                eclipseId: orbit.receiverId.eclipseId,
                deniedAt: orbit.deniedAt || orbit.updatedAt
            }));

        res.status(200).json({
            message: 'Denied users retrieved successfully',
            deniedUsers
        });
    } catch (error) {
        console.error('Error getting denied users:', error);
        res.status(500).json({ message: 'Error getting denied users', error: error.message });
    }
};

const removeConnection = async (req, res) => {
    try {
        const userId = req.user.id;
        const otherUserId = req.params.connectionId;

        const orbitId = await getOrbitIdByUserId(userId, otherUserId);

        if (!orbitId) {
            return res.status(404).json({ message: 'Connection not found' });
        }

        await User.findByIdAndUpdate(userId, { $pull: { friends: otherUserId } });
        await User.findByIdAndUpdate(otherUserId, { $pull: { friends: userId } });
        await Orbit.deleteMany({
            ...pairQuery(userId, otherUserId),
            status: 'accepted'
        });

        res.status(200).json({
            message: 'Connection removed successfully',
            removedConnectionId: orbitId
        });
    } catch (error) {
        console.error('Error removing connection:', error);
        res.status(500).json({ message: 'Error removing connection', error: error.message });
    }
};

module.exports = {
    sendConnectionRequest,
    acceptConnectionRequest,
    denyConnectionRequest,
    getUserOrbits,
    cancelConnectionRequest,
    checkRelationshipStatus,
    getDeniedList,
    removeConnection
};