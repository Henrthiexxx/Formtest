// Settings Module - App configuration management
export class SettingsModule {
    constructor(app) {
        this.app = app;
        this.settings = this.getDefaults();
        this.load();
    }

    getDefaults() {
        return {
            // Appearance
            theme: 'dark-blue',
            currency: 'BRL',
            locale: 'pt-BR',
            dateFormat: 'DD/MM/YYYY',
            
            // Behavior
            mode: 'personal',
            autoSync: true,
            syncInterval: 30000,
            
            // Alerts
            lowBalanceAlert: 100,
            budgetAlertThreshold: 80,
            dueDateReminderDays: 7,
            enableNotifications: true,
            
            // Display
            showCents: true,
            defaultView: 'overview',
            itemsPerPage: 20,
            
            // Categories (will be populated separately)
            expenseCategories: [],
            incomeCategories: [],
            
            // Cost centers & Projects
            costCenters: [],
            projects: []
        };
    }

    load() {
        try {
            const saved = JSON.parse(localStorage.getItem('fhub_settings') || '{}');
            this.settings = { ...this.getDefaults(), ...saved };
        } catch (e) {
            this.settings = this.getDefaults();
        }
        this.applyTheme();
    }

    save() {
        localStorage.setItem('fhub_settings', JSON.stringify(this.settings));
        
        // Sync to Firebase if logged in
        if (this.app.sync?.autoSync) {
            this.app.sync.addToQueue({
                type: 'update',
                collection: 'settings',
                docId: 'config',
                data: this.settings
            });
        }
    }

    get(key) {
        return this.settings[key];
    }

    set(key, value) {
        this.settings[key] = value;
        this.save();
        
        // Apply immediate effects
        if (key === 'theme') this.applyTheme();
        if (key === 'autoSync') this.app.sync?.setAutoSync(value);
        
        return value;
    }

    getAll() {
        return { ...this.settings };
    }

    update(updates) {
        this.settings = { ...this.settings, ...updates };
        this.save();
        if (updates.theme) this.applyTheme();
    }

    reset() {
        this.settings = this.getDefaults();
        this.save();
        this.applyTheme();
    }

    // Theme
    applyTheme() {
        document.body.setAttribute('data-theme', this.settings.theme);
    }

    toggleTheme() {
        const newTheme = this.settings.theme === 'dark-blue' ? 'dark-black' : 'dark-blue';
        this.set('theme', newTheme);
        return newTheme;
    }

    // Mode
    toggleMode() {
        const newMode = this.settings.mode === 'personal' ? 'business' : 'personal';
        this.set('mode', newMode);
        return newMode;
    }

    // Cost Centers
    addCostCenter(name) {
        if (!name || this.settings.costCenters.includes(name)) return false;
        this.settings.costCenters.push(name);
        this.save();
        return true;
    }

    removeCostCenter(name) {
        const idx = this.settings.costCenters.indexOf(name);
        if (idx === -1) return false;
        this.settings.costCenters.splice(idx, 1);
        this.save();
        return true;
    }

    getCostCenters() {
        return [...this.settings.costCenters];
    }

    // Projects
    addProject(project) {
        const id = crypto.randomUUID();
        this.settings.projects.push({ id, ...project, createdAt: new Date().toISOString() });
        this.save();
        return id;
    }

    updateProject(id, updates) {
        const idx = this.settings.projects.findIndex(p => p.id === id);
        if (idx === -1) return false;
        this.settings.projects[idx] = { ...this.settings.projects[idx], ...updates };
        this.save();
        return true;
    }

    removeProject(id) {
        const idx = this.settings.projects.findIndex(p => p.id === id);
        if (idx === -1) return false;
        this.settings.projects.splice(idx, 1);
        this.save();
        return true;
    }

    getProjects() {
        return [...this.settings.projects];
    }

    // Import data
    async importData(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = async (e) => {
                try {
                    const ext = file.name.split('.').pop().toLowerCase();
                    let data;

                    if (ext === 'json') {
                        data = JSON.parse(e.target.result);
                        await this.processBackup(data);
                    } else if (ext === 'csv') {
                        data = this.parseCSV(e.target.result);
                        await this.importTransactions(data);
                    } else if (ext === 'xlsx' || ext === 'xls') {
                        const XLSX = window.XLSX;
                        if (!XLSX) throw new Error('XLSX library not loaded');
                        
                        const workbook = XLSX.read(e.target.result, { type: 'binary' });
                        const sheet = workbook.Sheets[workbook.SheetNames[0]];
                        data = XLSX.utils.sheet_to_json(sheet);
                        await this.importTransactions(data);
                    } else {
                        throw new Error('Formato não suportado');
                    }

                    resolve({ success: true, count: data.length || 0 });
                } catch (error) {
                    reject(error);
                }
            };

            reader.onerror = () => reject(new Error('Erro ao ler arquivo'));

            if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
                reader.readAsBinaryString(file);
            } else {
                reader.readAsText(file);
            }
        });
    }

    parseCSV(content) {
        const lines = content.trim().split('\n');
        if (lines.length < 2) return [];

        const headers = lines[0].split(/[;,]/).map(h => h.trim().replace(/"/g, ''));
        
        return lines.slice(1).map(line => {
            const values = line.split(/[;,]/).map(v => v.trim().replace(/"/g, ''));
            const obj = {};
            headers.forEach((h, i) => obj[h] = values[i]);
            return obj;
        });
    }

    async processBackup(backup) {
        if (!backup.data) throw new Error('Formato de backup inválido');

        const { transactions, accounts, categories, goals, recurrences, settings } = backup.data;

        if (transactions) {
            localStorage.setItem('fhub_transactions', JSON.stringify(transactions));
            this.app.transactions?.load();
        }
        if (accounts) {
            localStorage.setItem('fhub_accounts', JSON.stringify(accounts));
            this.app.accounts?.load();
        }
        if (categories) {
            localStorage.setItem('fhub_categories', JSON.stringify(categories));
            this.app.categories?.load();
        }
        if (goals) {
            localStorage.setItem('fhub_goals', JSON.stringify(goals));
            this.app.goals?.load();
        }
        if (recurrences) {
            localStorage.setItem('fhub_recurrences', JSON.stringify(recurrences));
            this.app.recurrences?.load();
        }
        if (settings) {
            this.update(settings);
        }

        this.app.showToast('Backup restaurado com sucesso!', 'success');
    }

    async importTransactions(data) {
        const fieldMap = {
            'Data': 'date',
            'Descrição': 'description',
            'Valor': 'amount',
            'Categoria': 'category',
            'Tipo': 'type',
            'Conta': 'account',
            'Status': 'status'
        };

        const transactions = data.map(row => {
            const t = { id: crypto.randomUUID() };
            
            Object.entries(row).forEach(([key, value]) => {
                const mapped = fieldMap[key] || key.toLowerCase();
                
                if (mapped === 'amount' || mapped === 'valor') {
                    t.amount = parseFloat(String(value).replace(/[^\d,.-]/g, '').replace(',', '.')) || 0;
                } else if (mapped === 'date' || mapped === 'data') {
                    t.date = this.parseDate(value);
                } else if (mapped === 'type' || mapped === 'tipo') {
                    t.type = String(value).toLowerCase().includes('desp') ? 'expense' : 'income';
                } else if (mapped === 'status') {
                    t.status = String(value).toLowerCase().includes('pag') ? 'paid' : 'pending';
                } else {
                    t[mapped] = value;
                }
            });

            t.type = t.type || 'expense';
            t.status = t.status || 'pending';
            t.date = t.date || new Date().toISOString().split('T')[0];
            t.createdAt = new Date().toISOString();

            return t;
        });

        // Merge with existing
        const existing = JSON.parse(localStorage.getItem('fhub_transactions') || '[]');
        localStorage.setItem('fhub_transactions', JSON.stringify([...existing, ...transactions]));
        this.app.transactions?.load();

        this.app.showToast(`${transactions.length} transações importadas!`, 'success');
    }

    parseDate(value) {
        if (!value) return new Date().toISOString().split('T')[0];
        
        // Try common formats
        const formats = [
            /^(\d{4})-(\d{2})-(\d{2})/, // YYYY-MM-DD
            /^(\d{2})\/(\d{2})\/(\d{4})/, // DD/MM/YYYY
            /^(\d{2})-(\d{2})-(\d{4})/ // DD-MM-YYYY
        ];

        for (const fmt of formats) {
            const match = String(value).match(fmt);
            if (match) {
                if (fmt === formats[0]) return `${match[1]}-${match[2]}-${match[3]}`;
                return `${match[3]}-${match[2]}-${match[1]}`;
            }
        }

        const date = new Date(value);
        return isNaN(date) ? new Date().toISOString().split('T')[0] : date.toISOString().split('T')[0];
    }

    // Render settings UI
    renderUI() {
        const container = document.getElementById('settings-container');
        if (!container) return;

        // The UI is already in HTML, just update values
        this.updateUIValues();
        this.bindUIEvents();
    }

    updateUIValues() {
        // Theme
        const themeSelect = document.getElementById('theme-select');
        if (themeSelect) themeSelect.value = this.settings.theme;

        // Auto sync
        const autoSyncToggle = document.getElementById('auto-sync-toggle');
        if (autoSyncToggle) autoSyncToggle.checked = this.settings.autoSync;

        // Low balance
        const lowBalanceInput = document.getElementById('low-balance-alert');
        if (lowBalanceInput) lowBalanceInput.value = this.settings.lowBalanceAlert;

        // Notifications
        const notifToggle = document.getElementById('enable-notifications');
        if (notifToggle) notifToggle.checked = this.settings.enableNotifications;
    }

    bindUIEvents() {
        // Theme change
        document.getElementById('theme-select')?.addEventListener('change', (e) => {
            this.set('theme', e.target.value);
        });

        // Auto sync toggle
        document.getElementById('auto-sync-toggle')?.addEventListener('change', (e) => {
            this.set('autoSync', e.target.checked);
        });

        // Low balance alert
        document.getElementById('low-balance-alert')?.addEventListener('change', (e) => {
            this.set('lowBalanceAlert', parseFloat(e.target.value) || 100);
        });

        // Notifications toggle
        document.getElementById('enable-notifications')?.addEventListener('change', (e) => {
            this.set('enableNotifications', e.target.checked);
            if (e.target.checked) {
                Notification.requestPermission();
            }
        });

        // Export backup button
        document.getElementById('export-backup')?.addEventListener('click', () => {
            this.app.export?.exportBackup();
        });

        // Import zone
        const importZone = document.getElementById('import-zone');
        if (importZone) {
            importZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                importZone.classList.add('dragover');
            });

            importZone.addEventListener('dragleave', () => {
                importZone.classList.remove('dragover');
            });

            importZone.addEventListener('drop', async (e) => {
                e.preventDefault();
                importZone.classList.remove('dragover');
                
                const file = e.dataTransfer.files[0];
                if (file) {
                    try {
                        await this.importData(file);
                    } catch (error) {
                        this.app.showToast(error.message, 'error');
                    }
                }
            });

            importZone.addEventListener('click', () => {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json,.csv,.xlsx,.xls';
                input.onchange = async (e) => {
                    const file = e.target.files[0];
                    if (file) {
                        try {
                            await this.importData(file);
                        } catch (error) {
                            this.app.showToast(error.message, 'error');
                        }
                    }
                };
                input.click();
            });
        }

        // Full sync button
        document.getElementById('full-sync')?.addEventListener('click', () => {
            this.app.sync?.fullSync();
        });
    }
}