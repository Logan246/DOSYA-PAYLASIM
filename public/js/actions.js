const Actions = {
    selectedPaths: [],
    targetMovePath: "",

    init() {
        this.createModal();
        this.bindEvents();
    },

    createModal() {
        if(document.getElementById('moveModal')) return;
        const html = `
            <div id="moveModal" class="move-modal">
                <div class="modal-body">
                    <div class="modal-header">Dosyaları/Klasörleri Taşı</div>
                    <div id="modalFolderList" class="modal-list"></div>
                    <div class="modal-footer" style="padding:15px; border-top:1px solid #eee; display:flex; justify-content:flex-end; gap:10px;">
                        <button class="btn btn-action" style="background:#f1f5f9; color:#64748b" onclick="Actions.closeModal()">İptal</button>
                        <button id="btnConfirmMove" class="btn btn-primary">Buraya Taşı</button>
                    </div>
                </div>
            </div>`;
        document.body.insertAdjacentHTML('beforeend', html);
    },

    bindEvents() {
        document.addEventListener('change', (e) => {
            if (e.target.classList.contains('file-check')) this.updateSelection();
        });

        document.getElementById('btnMove').onclick = () => this.openMoveModal();
        document.getElementById('btnDelete').onclick = () => this.handleDelete();
        document.getElementById('btnCancelSelection').onclick = () => this.clearSelection();
    },

    updateSelection() {
        const checks = document.querySelectorAll('.file-check:checked');
        this.selectedPaths = Array.from(checks).map(c => c.dataset.path);
        
        const actionBar = document.getElementById('actionBar');
        const defaultHeader = document.getElementById('defaultHeader');
        
        if (this.selectedPaths.length > 0) {
            actionBar.style.display = 'flex';
            defaultHeader.style.visibility = 'hidden';
            document.getElementById('selectedInfo').innerText = `${this.selectedPaths.length} öğe seçildi`;
        } else {
            actionBar.style.display = 'none';
            defaultHeader.style.visibility = 'visible';
        }
    },

    clearSelection() {
        document.querySelectorAll('.file-check').forEach(c => c.checked = false);
        this.updateSelection();
    },

    async openMoveModal() {
        const data = await Api.getAllData();
        // Sadece klasörleri filtrele (Hedef klasör olmalı)
        const folders = data.allItems.filter(i => i.isDir);
        const listDiv = document.getElementById('modalFolderList');
        
        listDiv.innerHTML = `<div class="modal-folder-item" onclick="Actions.setTarget('')">
            <i class="fas fa-home"></i> Ana Dizin</div>`;
        
        folders.forEach(f => {
            // Seçili olanların içine taşınmayı engelle
            const isSelf = this.selectedPaths.some(p => f.path === p || f.path.startsWith(p + "\\"));
            if(!isSelf) {
                listDiv.innerHTML += `<div class="modal-folder-item" onclick="Actions.setTarget('${f.path.replace(/\\/g, '\\\\')}')">
                    <i class="fas fa-folder"></i> ${f.path}</div>`;
            }
        });

        document.getElementById('moveModal').style.display = 'flex';

        document.getElementById('btnConfirmMove').onclick = async () => {
            const res = await Api.moveItems(this.selectedPaths, this.targetMovePath);
            if(res.ok) {
                this.closeModal();
                this.clearSelection();
                App.init(); 
            }
        };
    },

    setTarget(path) {
        this.targetMovePath = path;
        document.querySelectorAll('.modal-folder-item').forEach(el => el.style.background = 'none');
        event.currentTarget.style.background = '#eff6ff';
    },

    closeModal() { document.getElementById('moveModal').style.display = 'none'; }
};
document.addEventListener('DOMContentLoaded', () => Actions.init());