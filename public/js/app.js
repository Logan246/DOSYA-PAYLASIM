const App = {
    currentPath: "",
    items: [],
    allFiles: [],

    async init() {
        const data = await Api.browse(this.currentPath);
        this.items = data.items;
        document.getElementById('userNameDisplay').innerText = data.user.name.toUpperCase();
        
        UI.renderBreadcrumb(this.currentPath);
        UI.render(this.items, 'mainContent');
        
        const all = await Api.getAllData();
        this.allFiles = all.allItems;
        this.bindEvents();
    },

    bindEvents() {
        const content = document.getElementById('mainContent');
        content.ondragover = (e) => { e.preventDefault(); content.style.border = "2px dashed #3b82f6"; };
        content.ondragleave = () => content.style.border = "none";
        content.ondrop = async (e) => {
            e.preventDefault();
            content.style.border = "none";
            if(e.dataTransfer.files.length > 0) {
                await Api.upload(this.currentPath, e.dataTransfer.files);
                this.init();
            }
        };

        document.getElementById('fileUp').onchange = async (e) => {
            if(e.target.files.length > 0) {
                await Api.upload(this.currentPath, e.target.files);
                this.init();
            }
        };

        document.getElementById('setGrid').onclick = () => { UI.viewType = 'grid'; this.refresh(); };
        document.getElementById('setList').onclick = () => { UI.viewType = 'list'; this.refresh(); };
        document.getElementById('searchInput').oninput = (e) => this.handleSearch(e.target.value);

        document.onclick = (e) => {
            const b = e.target.closest('.breadcrumb b');
            if (b) return this.git(b.dataset.path);

            const f = e.target.closest('.file-card, .file-row, .file-clickable');
            if (f && !e.target.classList.contains('file-check')) {
                const idx = f.closest('[data-idx]').dataset.idx;
                this.handleItemClick(this.items[idx]);
            }
        };
    },

    refresh() {
        document.getElementById('setGrid').classList.toggle('active', UI.viewType === 'grid');
        document.getElementById('setList').classList.toggle('active', UI.viewType === 'list');
        UI.render(this.items, 'mainContent');
    },

    handleSearch(q) {
        if (q.length < 2) return UI.render(this.items, 'mainContent');
        const m = this.allFiles.filter(f => f.displayName.toLowerCase().includes(q.toLowerCase()));
        UI.render(m, 'mainContent');
    },

    git(path) { this.currentPath = path; this.init(); },

    handleItemClick(item) {
        if (item.isDir) this.git(item.path);
        else window.location.href = `/download?path=${encodeURIComponent(item.path)}`;
    },

    handlers: {
        async yeniKlasor() {
            const n = prompt("Klasör Adı:");
            if (n) { await Api.createFolder(n, App.currentPath); App.init(); }
        }
    }
};
document.addEventListener('DOMContentLoaded', () => App.init());