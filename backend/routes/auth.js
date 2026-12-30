import express from 'express';
const router = express.Router();
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import Gym from '../models/Gym.js';
import Trainer from '../models/Trainer.js';
import Member from '../models/Member.js';
import logger from '../utils/logger.js';
import EventLog from '../models/EventLog.js';
import authMiddleware from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import {
    registerValidation,
    loginValidation,
    profileUpdateValidation,
} from '../validators/auth.validators.js';

// Configure Multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage });

// Register
router.post(
    '/register',
    upload.array('photos', 5),
    registerValidation,
    validate,
    async (req, res, next) => {
        const { role, email, password, name } = req.body;

        try {
            let user;
            let Model;

            switch (role) {
                case 'gym': {
                    const { gymName, address, city, ownerName, ownerEmail } = req.body;
                    Model = Gym;
                    user = new Gym({ email, password, gymName, address, city, ownerName, ownerEmail });
                    if (req.files && req.files.length > 0) {
                        const uploadPromises = req.files.map(
                            (file) =>
                                new Promise((resolve, reject) => {
                                    cloudinary.uploader
                                        .upload_stream(
                                            { folder: 'gym_photos' },
                                            (error, result) => {
                                                if (error) reject(error);
                                                resolve(result.secure_url);
                                            },
                                        )
                                        .end(file.buffer);
                                }),
                        );
                        const uploadedPhotos = await Promise.all(uploadPromises);
                        user.photos = uploadedPhotos;
                    }
                    break;
                }
                case 'trainer': {
                    const { experienceYears, experienceMonths } = req.body;
                    Model = Trainer;
                    user = new Trainer({ email, password, name, experienceYears, experienceMonths });
                    break;
                }
                case 'member':
                    Model = Member;
                    user = new Member({ email, password, name, contact: req.body.contact });
                    break;
                default:
                    return res.status(400).json({ message: 'Invalid role' });
            }

            const existingUser = await Model.findOne({ email });
            if (existingUser) {
                return res.status(400).json({ message: 'Email already exists' });
            }

            await user.save();

            // Log the registration event
            const eventLog = new EventLog({
                event: 'Register',
                page: 'N/A',
                user: user._id,
                userModel: role.charAt(0).toUpperCase() + role.slice(1),
                details: `${role.charAt(0).toUpperCase() + role.slice(1)} registered`,
            });
            await eventLog.save();

            const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
                expiresIn: '1h',
            });

            res.status(201).json({
                token,
                user: { id: user._id, email: user.email, role: user.role },
            });
        } catch (error) {
            next(error);
        }
    },
);

// Login
router.post('/login', loginValidation, validate, async (req, res, next) => {
    const { email, password, role } = req.body;

    try {
        let Model;

        switch (role) {
            case 'admin':
                Model = Admin;
                break;
            case 'gym':
                Model = Gym;
                break;
            case 'trainer':
                Model = Trainer;
                break;
            case 'member':
                Model = Member;
                break;
            default:
                return res.status(400).json({ message: 'Invalid role' });
        }

        const user = await Model.findOne({ email });
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        const isMatch = await user.matchPassword(password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Log the login event
        const eventLog = new EventLog({
            event: 'Login',
            page: 'N/A',
            user: user._id,
            userModel: role.charAt(0).toUpperCase() + role.slice(1),
            details: `${role.charAt(0).toUpperCase() + role.slice(1)} logged in`,
        });
        await eventLog.save();

        const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
            expiresIn: '1h',
        });

        res.json({ token, user: { id: user._id, email: user.email, role: user.role } });
    } catch (error) {
        logger.error('Login error:', error);
        next(error);
    }
});

// Get Profile
router.get('/profile', authMiddleware, async (req, res, next) => {
    try {
        let user;
        switch (req.user.role) {
            case 'admin':
                user = await Admin.findById(req.user.id).select('-password');
                break;
            case 'gym':
                user = await Gym.findById(req.user.id).select('-password');
                break;
            case 'trainer':
                user = await Trainer.findById(req.user.id).select('-password');
                break;
            case 'member':
                user = await Member.findById(req.user.id).select('-password');
                break;
        }
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user);
    } catch (error) {
        next(error);
    }
});

// Update Profile
router.put(
    '/profile',
    authMiddleware,
    upload.single('profileImage'),
    profileUpdateValidation,
    validate,
    async (req, res, next) => {
        const { name, password } = req.body;

        try {
            let Model;

            switch (req.user.role) {
                case 'admin':
                    Model = Admin;
                    break;
                case 'gym':
                    Model = Gym;
                    break;
                case 'trainer':
                    Model = Trainer;
                    break;
                case 'member':
                    Model = Member;
                    break;
                default:
                    return res.status(400).json({ message: 'Invalid role' });
            }

            const user = await Model.findById(req.user.id);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (name) user.name = name;
            if (password) {
                user.password = password;
            }
            if (req.file) {
                const uploadResult = await new Promise((resolve, reject) => {
                    cloudinary.uploader
                        .upload_stream({ folder: 'profile_images' }, (error, result) => {
                            if (error) reject(error);
                            resolve(result.secure_url);
                        })
                        .end(req.file.buffer);
                });
                user.profileImage = uploadResult;
            }

            await user.save();

            // Log the profile update event
            const eventLog = new EventLog({
                event: 'Profile Update',
                page: '/profile',
                user: user._id,
                userModel: req.user.role.charAt(0).toUpperCase() + req.user.role.slice(1),
                details: `${req.user.role.charAt(0).toUpperCase() + req.user.role.slice(1)} updated profile`,
            });
            await eventLog.save();

            res.json({
                message: 'Profile updated',
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    profileImage: user.profileImage,
                },
            });
        } catch (error) {
            next(error);
        }
    },
);

export default router;
