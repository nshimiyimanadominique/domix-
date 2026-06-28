const express = require('express');
const http = require('http');
const socketio = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');
const connectDB = require('./backend/config/db');

// Load env vars
dotenv.config();

// Connect to database
connectDB();

const app = express();
const server = http.createServer(app);
const io = socketio(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

app.set('io', io);

// Middleware
app.use(express.json());
app.use(cors());
app.use(helmet());

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api', limiter);

// Set static folder
const path = require('path');
app.use(express.static(path.join(__dirname, 'frontend')));

// Import routes
const authRoutes = require('./backend/routes/authRoutes');
const userRoutes = require('./backend/routes/userRoutes');
const { protect } = require('./backend/middleware/authMiddleware');
const postRoutes = require('./backend/routes/postRoutes');
const messageRoutes = require('./backend/routes/messageRoutes');
const storyRoutes = require('./backend/routes/storyRoutes');
const aiRoutes = require('./backend/routes/aiRoutes');
const liveRoutes = require('./backend/routes/liveRoutes');
const analyticsRoutes = require('./backend/routes/analyticsRoutes');
const walletRoutes = require('./backend/routes/walletRoutes');
const creatorRoutes = require('./backend/routes/creatorRoutes');
const notificationRoutes = require('./backend/routes/notificationRoutes');
const audioRoutes = require('./backend/routes/audioRoutes');
const marketplaceRoutes = require('./backend/routes/marketplaceRoutes');

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/stories', storyRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/live', liveRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/creator', creatorRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/audio', audioRoutes);
app.use('/api/marketplace', marketplaceRoutes);

// Public routes (friendly URLs)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'frontend', 'login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'frontend', 'register.html')));
app.get('/verify-email', (req, res) => res.sendFile(path.join(__dirname, 'frontend', 'verify.html')));
app.get('/forgot-password', (req, res) => res.sendFile(path.join(__dirname, 'frontend', 'login.html')));

// Protected app routes (static HTML)
// Any user missing/invalid JWT will be redirected to /login
const requireAuthHtml = (htmlPath) => {
    return [
        (req, res, next) => {
            // protect() returns JSON 401; for HTML pages we redirect to /login
            const token = req.headers?.authorization?.startsWith('Bearer')
                ? req.headers.authorization.split(' ')[1]
                : null;

            if (!token) return res.redirect('/login');

            protect(req, res, () => next());
        },
        (req, res) => {
            const file = path.join(__dirname, 'frontend', htmlPath);
            res.sendFile(file);
        }
    ];
};

app.get('/home', ...requireAuthHtml('index.html'));
app.get('/explore', ...requireAuthHtml('explore.html'));
app.get('/notifications', ...requireAuthHtml('notifications.html'));
app.get('/messages', ...requireAuthHtml('messages.html'));
app.get('/chat/:id', ...requireAuthHtml('messages.html'));
app.get('/profile/:username', ...requireAuthHtml('profile.html'));
app.get('/edit-profile', ...requireAuthHtml('settings.html'));
app.get('/settings', ...requireAuthHtml('settings.html'));


// Post system pages
app.get('/create-post', (req, res) => res.sendFile(path.join(__dirname, 'frontend', 'add.html')));
app.get('/post/:id', (req, res) => res.sendFile(path.join(__dirname, 'frontend', 'index.html')));

// Social pages
app.get('/friends', (req, res) => res.sendFile(path.join(__dirname, 'frontend', 'groups.html')));
app.get('/followers', (req, res) => res.sendFile(path.join(__dirname, 'frontend', 'groups.html')));
app.get('/suggestions', (req, res) => res.sendFile(path.join(__dirname, 'frontend', 'pages.html')));

// Security
app.get('/change-password', ...requireAuthHtml('settings.html'));
app.get('/two-factor', ...requireAuthHtml('settings.html'));
app.get('/logout', (req, res) => res.redirect('/login'));


// Settings sub-pages
app.get('/settings/account', ...requireAuthHtml('settings.html'));
app.get('/settings/privacy', ...requireAuthHtml('settings.html'));
app.get('/settings/security', ...requireAuthHtml('settings.html'));
app.get('/settings/notifications', ...requireAuthHtml('settings.html'));


// Admin panel routes (protected)
app.get('/admin', ...requireAuthHtml('admin.html'));
app.get('/admin/users', ...requireAuthHtml('admin.html'));
app.get('/admin/posts', ...requireAuthHtml('admin.html'));
app.get('/admin/reports', ...requireAuthHtml('admin.html'));
app.get('/admin/analytics', ...requireAuthHtml('admin.html'));



// Real-time Chat & Notifications
io.on('connection', (socket) => {
    console.log('New WebSocket Connection...');

    socket.on('join', ({ userId }) => {
        socket.join(userId);
        console.log(`User ${userId} joined their personal room`);
    });

    socket.on('sendMessage', (messageData) => {
        const { receiverId, conversationId } = messageData;
        if (receiverId) {
            socket.to(receiverId).emit('receiveMessage', messageData);
        } else if (conversationId) {
            socket.to(conversationId).emit('receiveMessage', messageData);
        }
    });

    socket.on('typing', ({ conversationId, userId, username }) => {
        socket.to(conversationId).emit('displayTyping', { userId, username });
    });

    socket.on('stopTyping', ({ conversationId, userId }) => {
        socket.to(conversationId).emit('hideTyping', { userId });
    });

    socket.on('markAsSeen', ({ messageId, conversationId, userId }) => {
        socket.to(conversationId).emit('messageSeen', { messageId, userId });
    });

    socket.on('joinConversation', (conversationId) => {
        socket.join(conversationId);
        console.log(`User joined conversation room: ${conversationId}`);
    });

    socket.on('sendNotification', (notificationData) => {
        const { userId } = notificationData;
        socket.to(userId).emit('receiveNotification', notificationData);
    });

    socket.on('disconnect', () => {
        console.log('User disconnected');
    });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});
