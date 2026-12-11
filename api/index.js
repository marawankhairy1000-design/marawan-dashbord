const express = require('express');
const axios = require('axios');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const app = express();
app.use(cors());
app.use(cookieParser());

// ⚠️ حط بياناتك هنا (من Discord Developer Portal)
const CLIENT_ID = '1581001387704058050'; 
const CLIENT_SECRET = 'حط_الـ_Client_Secret_هنا'; 
const REDIRECT_URI = 'https://marawan-dashbord-a17o.vercel.app/api/auth/callback'; // غير الرابط ده لاسم مشروعك الجديد

// 1. تسجيل الدخول
app.get('/api/auth/discord', (req, res) => {
    const url = `https://discord.com/api/oauth2/authorize?client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&response_type=code&scope=identify%20guilds`;
    res.redirect(url);
});

// 2. بعد ما ديسكورد يرجع المستخدم
app.get('/api/auth/callback', async (req, res) => {
    const code = req.query.code;
    if (!code) return res.redirect('/?error=no_code');

    try {
        // تبديل الكود بـ Token
        const tokenResponse = await axios.post('https://discord.com/api/oauth2/token', new URLSearchParams({
            client_id: CLIENT_ID,
            client_secret: CLIENT_SECRET,
            grant_type: 'authorization_code',
            code: code,
            redirect_uri: REDIRECT_URI,
        }), { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });

        const accessToken = tokenResponse.data.access_token;

        // جلب بيانات المستخدم
        const userResponse = await axios.get('https://discord.com/api/users/@me', {
            headers: { Authorization: `Bearer ${accessToken}` }
        });

        // جلب سيرفرات المستخدم
        const guildsResponse = await axios.get('https://discord.com/api/users/@me/guilds', {
            headers: { Authorization: `Bearer ${accessToken}` }
        });

        // فلترة السيرفرات اللي هو أدمن فيها (صلاحية 8 = Administrator)
        const adminGuilds = guildsResponse.data.filter(g => (g.permissions & 8) === 8);

        // حفظ البيانات في كوكيز
        res.cookie('user', JSON.stringify(userResponse.data), { secure: true, sameSite: 'none' });
        res.cookie('guilds', JSON.stringify(adminGuilds), { secure: true, sameSite: 'none' });
        
        res.redirect('/');
    } catch (error) {
        console.error(error.response ? error.response.data : error.message);
        res.redirect('/?error=auth_failed');
    }
});

// 3. API عشان الداشبورد يجيب السيرفرات
app.get('/api/servers', (req, res) => {
    const guilds = req.cookies.guilds ? JSON.parse(req.cookies.guilds) : [];
    res.json(guilds);
});

module.exports = app;
