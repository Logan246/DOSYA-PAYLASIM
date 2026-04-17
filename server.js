const express = require('express');
const multer = require('multer');
const session = require('express-session');
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

const app = express();
const PORT = 3000;

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');

if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);
if (!fs.existsSync(PUBLIC_DIR)) fs.mkdirSync(PUBLIC_DIR);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: 'zeybek-drive-ultimate-2026',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

const auth = (req, res, next) => {
    if (req.session.user) next();
    else res.status(401).json({ error: "Giriş gerekli" });
};

// Yardımcı Fonksiyon: Dosya ismindeki sistem sayılarını temizler (Görüntüleme için)
const getCleanName = (name) => {
    if (!name) return "";
    // 1776442371989_dosya.pdf -> dosya.pdf
    if (name.includes('_') && !isNaN(name.split('_')[0])) {
        return name.split('_').slice(1).join('_');
    }
    return name;
};

const getSafePath = (reqPath = "") => {
    const targetPath = path.resolve(UPLOADS_DIR, reqPath);
    if (!targetPath.startsWith(UPLOADS_DIR)) return UPLOADS_DIR;
    return targetPath;
};

// NUMARALANDIRMA MANTIĞI (Windows Usulü)
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const targetDir = getSafePath(req.body.path || "");
        if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
        cb(null, targetDir);
    },
    filename: (req, file, cb) => {
        const targetDir = getSafePath(req.body.path || "");
        let originalName = Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/\s+/g, '_');
        let finalName = originalName;
        let counter = 1;

        // Çakışma varsa numaralandır: dosya(1).pdf
        while (fs.existsSync(path.join(targetDir, finalName))) {
            const ext = path.extname(originalName);
            const base = path.basename(originalName, ext);
            finalName = `${base}(${counter})${ext}`;
            counter++;
        }
        cb(null, finalName);
    }
});
const upload = multer({ storage });

// ZIP VE DETAYLI İNDİRME
app.get('/download', auth, (req, res) => {
    const targetPath = getSafePath(req.query.path);
    if (!fs.existsSync(targetPath)) return res.status(404).send("Dosya bulunamadı.");

    const stats = fs.statSync(targetPath);
    const fileName = path.basename(targetPath);

    if (stats.isDirectory()) {
        const zip = new AdmZip();
        zip.addLocalFolder(targetPath);
        const zipBuffer = zip.toBuffer();
        res.set('Content-Type', 'application/octet-stream');
        res.set('Content-Disposition', `attachment; filename=${encodeURIComponent(fileName)}.zip`);
        return res.send(zipBuffer);
    } else {
        // İndirirken ismin başındaki sayıları silip gönderiyoruz
        return res.download(targetPath, getCleanName(fileName));
    }
});

app.get('/api/browse', auth, (req, res) => {
    const subPath = req.query.path || "";
    const targetDir = getSafePath(subPath);
    try {
        const items = fs.readdirSync(targetDir);
        const result = items.map(item => {
            const fullPath = path.join(targetDir, item);
            const stats = fs.statSync(fullPath);
            return {
                name: item,
                displayName: getCleanName(item), // Arayüzde temiz isim görünsün
                isDir: stats.isDirectory(),
                size: (stats.size / 1024).toFixed(2),
                date: stats.mtime,
                ext: path.extname(item).toLowerCase(),
                path: path.join(subPath, item)
            };
        });
        res.json({ items: result, currentPath: subPath, user: req.session.user });
    } catch (e) { res.status(500).send("Hata"); }
});

app.get('/api/all-data', auth, (req, res) => {
    let allFiles = []; let allFolders = [];
    const scan = (dir, relPath = "") => {
        const items = fs.readdirSync(dir);
        items.forEach(item => {
            const fullPath = path.join(dir, item);
            const stats = fs.statSync(fullPath);
            const itemRelPath = path.join(relPath, item);
            if (stats.isDirectory()) { 
                allFolders.push(itemRelPath); 
                scan(fullPath, itemRelPath); 
            } else { 
                allFiles.push({ 
                    name: item, 
                    displayName: getCleanName(item), // Burası artık temiz!
                    path: itemRelPath, 
                    date: stats.mtime 
                }); 
            }
        });
    };
    scan(UPLOADS_DIR);
    res.json({ folders: allFolders, recent: allFiles.sort((a,b)=>b.date-a.date).slice(0,10) });
});

app.post('/api/move', auth, (req, res) => {
    const { filePaths, targetDirPath } = req.body;
    filePaths.forEach(oldP => {
        const oldFull = getSafePath(oldP);
        const newFull = path.join(getSafePath(targetDirPath), path.basename(oldFull));
        if (fs.existsSync(oldFull)) fs.renameSync(oldFull, newFull);
    });
    res.json({ success: true });
});

app.post('/api/mkdir', auth, (req, res) => {
    const folderName = req.body.folderName.replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, "_");
    const target = path.join(getSafePath(req.body.currentPath), folderName);
    if (!fs.existsSync(target)) fs.mkdirSync(target);
    res.json({ success: true });
});

app.post('/api/rename', auth, (req, res) => {
    const oldFull = getSafePath(req.body.oldPath);
    const newFull = path.join(path.dirname(oldFull), req.body.newName);
    if (fs.existsSync(oldFull)) fs.renameSync(oldFull, newFull);
    res.json({ success: true });
});

app.post('/api/bulk-delete', auth, (req, res) => {
    req.body.paths.forEach(p => {
        const f = getSafePath(p);
        if (fs.existsSync(f)) {
            const stats = fs.statSync(f);
            if (stats.isDirectory()) {
                fs.rmSync(f, { recursive: true, force: true });
            } else {
                fs.unlinkSync(f);
            }
        }
    });
    res.json({ success: true });
});

app.post('/upload', auth, upload.array('files', 50), (req, res) => res.json({ success: true }));

app.post('/login', (req, res) => {
    const { user, pass } = req.body;
    if (pass === '1234') {
        req.session.user = { name: user || 'Misafir' };
        res.redirect('/');
    } else {
        res.send("Hatalı şifre! <a href='/login'>Tekrar dene</a>");
    }
});

app.get('/logout', (req, res) => { req.session.destroy(); res.redirect('/login'); });
app.get('/', (req, res) => req.session.user ? res.sendFile(path.join(PUBLIC_DIR, 'index.html')) : res.redirect('/login'));
app.get('/login', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'login.html')));
app.use(express.static('public'));

app.listen(PORT, () => console.log(`🚀 Sunucu http://localhost:${PORT} portunda çalışıyor.`));