// Sync Module - Firebase synchronization with offline support
export class SyncModule {
    constructor(app) {
        this.app = app;
        this.syncQueue = [];
        this.isSyncing = false;
        this.autoSync = true;
        this.syncInterval = null;
        this.listeners = new Map();
        
        this.init();
    }

    init() {
        // Load queue from localStorage
        this.loadQueue();
        
        // Online/offline handlers
        window.addEventListener('online', () => this.onOnline());
        window.addEventListener('offline', () => this.onOffline());
        
        // Start auto-sync if enabled
        const settings = JSON.parse(localStorage.getItem('fhub_settings') || '{}');
        this.autoSync = settings.autoSync !== false;
        
        if (this.autoSync) {
            this.startAutoSync();
        }
    }

    // Queue Management
    loadQueue() {
        try {
            this.syncQueue = JSON.parse(localStorage.getItem('fhub_sync_queue') || '[]');
        } catch (e) {
            this.syncQueue = [];
        }
    }

    saveQueue() {
        localStorage.setItem('fhub_sync_queue', JSON.stringify(this.syncQueue));
    }

    addToQueue(operation) {
        operation.id = crypto.randomUUID();
        operation.timestamp = Date.now();
        operation.retries = 0;
        this.syncQueue.push(operation);
        this.saveQueue();
        
        if (navigator.onLine && this.autoSync) {
            this.processQueue();
        }
    }

    // Sync Operations
    async processQueue() {
        if (this.isSyncing || !this.syncQueue.length || !navigator.onLine) return;
        
        this.isSyncing = true;
        this.updateStatus('syncing');

        const firebase = this.app.firebase;
        if (!firebase?.currentUser) {
            this.isSyncing = false;
            this.updateStatus('offline');
            return;
        }

        const failedOps = [];

        for (const op of this.syncQueue) {
            try {
                await this.executeOperation(op);
            } catch (error) {
                console.error('Sync error:', error);
                op.retries++;
                if (op.retries < 3) {
                    failedOps.push(op);
                }
            }
        }

        this.syncQueue = failedOps;
        this.saveQueue();
        this.isSyncing = false;
        
        this.updateStatus(this.syncQueue.length ? 'pending' : 'synced');
    }

    async executeOperation(op) {
        const firebase = this.app.firebase;
        const userId = firebase.currentUser.uid;
        const basePath = `users/${userId}`;

        switch (op.type) {
            case 'add':
                await firebase.addDocument(`${basePath}/${op.collection}`, op.data);
                break;
            case 'update':
                await firebase.updateDocument(`${basePath}/${op.collection}/${op.docId}`, op.data);
                break;
            case 'delete':
                await firebase.deleteDocument(`${basePath}/${op.collection}/${op.docId}`);
                break;
            case 'batch':
                await firebase.batchWrite(op.operations.map(o => ({
                    ...o,
                    path: `${basePath}/${o.path}`
                })));
                break;
        }
    }

    // Real-time Listeners
    subscribe(collection, callback) {
        const firebase = this.app.firebase;
        if (!firebase?.currentUser) return null;

        const userId = firebase.currentUser.uid;
        const path = `users/${userId}/${collection}`;
        
        const unsubscribe = firebase.subscribe(path, (data) => {
            callback(data);
        });

        this.listeners.set(collection, unsubscribe);
        return unsubscribe;
    }

    unsubscribe(collection) {
        const unsubscribe = this.listeners.get(collection);
        if (unsubscribe) {
            unsubscribe();
            this.listeners.delete(collection);
        }
    }

    unsubscribeAll() {
        this.listeners.forEach(unsub => unsub());
        this.listeners.clear();
    }

    // Full Sync
    async fullSync() {
        if (!navigator.onLine) {
            this.app.showToast('Sem conexão com internet', 'warning');
            return false;
        }

        const firebase = this.app.firebase;
        if (!firebase?.currentUser) {
            this.app.showToast('Faça login para sincronizar', 'warning');
            return false;
        }

        this.updateStatus('syncing');

        try {
            const userId = firebase.currentUser.uid;
            const basePath = `users/${userId}`;

            // Download all data
            const [transactions, accounts, categories, goals, recurrences, settings] = await Promise.all([
                firebase.getCollection(`${basePath}/transactions`),
                firebase.getCollection(`${basePath}/accounts`),
                firebase.getDocument(`${basePath}/categories`),
                firebase.getCollection(`${basePath}/goals`),
                firebase.getCollection(`${basePath}/recurrences`),
                firebase.getDocument(`${basePath}/settings`)
            ]);

            // Update local storage
            localStorage.setItem('fhub_transactions', JSON.stringify(transactions || []));
            localStorage.setItem('fhub_accounts', JSON.stringify(accounts || []));
            localStorage.setItem('fhub_categories', JSON.stringify(categories || {}));
            localStorage.setItem('fhub_goals', JSON.stringify(goals || []));
            localStorage.setItem('fhub_recurrences', JSON.stringify(recurrences || []));
            localStorage.setItem('fhub_settings', JSON.stringify(settings || {}));

            // Notify modules to reload
            this.app.transactions?.load();
            this.app.accounts?.load();
            this.app.categories?.load();
            this.app.goals?.load();
            this.app.recurrences?.load();

            // Process pending uploads
            await this.processQueue();

            this.updateStatus('synced');
            this.app.showToast('Sincronização completa!', 'success');
            return true;
        } catch (error) {
            console.error('Full sync error:', error);
            this.updateStatus('error');
            this.app.showToast('Erro na sincronização', 'error');
            return false;
        }
    }

    // Upload local data to Firebase
    async uploadAll() {
        const firebase = this.app.firebase;
        if (!firebase?.currentUser) return false;

        this.updateStatus('syncing');

        try {
            const userId = firebase.currentUser.uid;
            const basePath = `users/${userId}`;

            const transactions = JSON.parse(localStorage.getItem('fhub_transactions') || '[]');
            const accounts = JSON.parse(localStorage.getItem('fhub_accounts') || '[]');
            const categories = JSON.parse(localStorage.getItem('fhub_categories') || '{}');
            const goals = JSON.parse(localStorage.getItem('fhub_goals') || '[]');
            const recurrences = JSON.parse(localStorage.getItem('fhub_recurrences') || '[]');

            // Batch upload
            const operations = [];

            transactions.forEach(t => {
                operations.push({ type: 'set', path: `${basePath}/transactions/${t.id}`, data: t });
            });

            accounts.forEach(a => {
                operations.push({ type: 'set', path: `${basePath}/accounts/${a.id}`, data: a });
            });

            goals.forEach(g => {
                operations.push({ type: 'set', path: `${basePath}/goals/${g.id}`, data: g });
            });

            recurrences.forEach(r => {
                operations.push({ type: 'set', path: `${basePath}/recurrences/${r.id}`, data: r });
            });

            // Upload in batches of 500
            for (let i = 0; i < operations.length; i += 500) {
                await firebase.batchWrite(operations.slice(i, i + 500));
            }

            // Upload single documents
            await firebase.updateDocument(`${basePath}/categories`, categories);

            this.updateStatus('synced');
            this.app.showToast('Upload completo!', 'success');
            return true;
        } catch (error) {
            console.error('Upload error:', error);
            this.updateStatus('error');
            return false;
        }
    }

    // Auto-sync
    startAutoSync(interval = 30000) {
        this.stopAutoSync();
        this.syncInterval = setInterval(() => {
            if (navigator.onLine && this.syncQueue.length) {
                this.processQueue();
            }
        }, interval);
    }

    stopAutoSync() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
        }
    }

    setAutoSync(enabled) {
        this.autoSync = enabled;
        if (enabled) {
            this.startAutoSync();
        } else {
            this.stopAutoSync();
        }
    }

    // Status
    updateStatus(status) {
        const indicator = document.querySelector('.sync-indicator');
        if (indicator) {
            indicator.className = `sync-indicator ${status}`;
            const text = indicator.querySelector('span');
            if (text) {
                const labels = {
                    syncing: 'Sincronizando...',
                    synced: 'Sincronizado',
                    offline: 'Offline',
                    pending: 'Pendente',
                    error: 'Erro'
                };
                text.textContent = labels[status] || status;
            }
        }
    }

    // Online/Offline handlers
    onOnline() {
        this.app.showToast('Conexão restabelecida', 'success');
        if (this.syncQueue.length) {
            this.processQueue();
        } else {
            this.updateStatus('synced');
        }
    }

    onOffline() {
        this.app.showToast('Você está offline', 'warning');
        this.updateStatus('offline');
    }

    // Conflict resolution
    resolveConflict(local, remote) {
        // Simple strategy: most recent wins
        const localTime = local.updatedAt || local.createdAt || 0;
        const remoteTime = remote.updatedAt || remote.createdAt || 0;
        return remoteTime > localTime ? remote : local;
    }

    // Get sync status
    getStatus() {
        return {
            online: navigator.onLine,
            queueLength: this.syncQueue.length,
            isSyncing: this.isSyncing,
            autoSync: this.autoSync
        };
    }

    // Cleanup
    destroy() {
        this.stopAutoSync();
        this.unsubscribeAll();
    }
}