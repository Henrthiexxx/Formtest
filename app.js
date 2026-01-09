/**
 * FinanceHub Pro - Main Application (DEBUG)
 */

import { FirebaseService } from './modules/firebase-config.js';
import { AuthModule } from './modules/auth.js';
import { TransactionsModule } from './modules/transactions.js';
import { AccountsModule } from './modules/accounts.js';
import { CategoriesModule } from './modules/categories.js';
import { RecurrencesModule } from './modules/recurrences.js';
import { GoalsModule } from './modules/goals.js';
import { ReportsModule } from './modules/reports.js';
import { ChartsModule } from './modules/charts.js';
import { ExportModule } from './modules/export.js';
import { SyncModule } from './modules/sync.js';
import { SimulatorModule } from './modules/simulator.js';
import { AlertsModule } from './modules/alerts.js';
import { ModalsModule } from './modules/modals.js';
import { SettingsModule } from './modules/settings.js';
import { Utils } from './modules/utils.js';

class FinanceHubApp {
    constructor() {
        console.log('[APP] Constructor');
        this.currentMode = 'personal';
        this.currentTab = 'overview';
        this.currentTheme = localStorage.getItem('fh_theme') || 'dark-blue';
        this.isOnline = navigator.onLine;
        this.modules = {};
    }

    async init() {
        console.log('[APP] init() started');
        try {
            console.log('[APP] Initializing Firebase...');
            await FirebaseService.init();
            console.log('[APP] Firebase OK');
            
            console.log('[APP] Creating modules...');
            this.modules = {
                auth: new AuthModule(this),
                transactions: new TransactionsModule(this),
                accounts: new AccountsModule(this),
                categories: new CategoriesModule(this),
                recurrences: new RecurrencesModule(this),
                goals: new GoalsModule(this),
                reports: new ReportsModule(this),
                charts: new ChartsModule(this),
                export: new ExportModule(this),
                sync: new SyncModule(this),
                simulator: new SimulatorModule(this),
                alerts: new AlertsModule(this),
                modals: new ModalsModule(this),
                settings: new SettingsModule(this)
            };
            console.log('[APP] Modules created');

            console.log('[APP] Setup listeners...');
            this.setupEventListeners();
            
            console.log('[APP] Apply theme...');
            this.applyTheme(this.currentTheme);
            
            console.log('[APP] Showing auth screen...');
            this.showAuth();
            
            console.log('[APP] Checking auth state...');
            this.modules.auth.checkAuthState();
            
            console.log('[APP] Loading addons...');
            await this.loadAddons();
            
            console.log('[APP] init() complete');
        } catch (e) {
            console.error('[APP] Init error:', e);
        } finally {
            console.log('[APP] Hiding loader...');
            this.hideLoader();
        }
    }

    setupEventListeners() {
        var self = this;
        
        document.getElementById('menu-toggle')?.addEventListener('click', function() {
            document.getElementById('sidebar').classList.toggle('open');
        });

        document.querySelectorAll('.nav-item').forEach(function(item) {
            item.addEventListener('click', function() {
                var tab = item.dataset.tab;
                if (tab) self.switchTab(tab);
            });
        });

        document.getElementById('theme-toggle')?.addEventListener('click', function() {
            self.toggleTheme();
        });

        document.querySelectorAll('.mode-btn').forEach(function(btn) {
            btn.addEventListener('click', function() {
                var mode = btn.dataset.mode;
                if (mode) self.switchMode(mode);
            });
        });

        document.getElementById('user-menu')?.addEventListener('click', function(e) {
            e.stopPropagation();
            var dropdown = document.querySelector('.user-dropdown');
            if (dropdown) dropdown.classList.toggle('hidden');
        });

        document.addEventListener('click', function() {
            var dropdown = document.querySelector('.user-dropdown');
            if (dropdown) dropdown.classList.add('hidden');
        });

        document.getElementById('btn-logout')?.addEventListener('click', function() {
            if (self.modules.auth) self.modules.auth.logout();
        });
    }

    switchTab(tabId) {
        document.querySelectorAll('.nav-item').forEach(function(item) {
            item.classList.toggle('active', item.dataset.tab === tabId);
        });
        document.querySelectorAll('.tab-content').forEach(function(tab) {
            tab.classList.toggle('active', tab.id === 'tab-' + tabId);
        });
        var sidebar = document.getElementById('sidebar');
        if (sidebar) sidebar.classList.remove('open');
        this.currentTab = tabId;
        this.onTabChange(tabId);
    }

    onTabChange(tabId) {
        console.log('[APP] Tab changed to:', tabId);
    }

    switchMode(mode) {
        document.querySelectorAll('.mode-btn').forEach(function(btn) {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });
        this.currentMode = mode;
    }

    toggleTheme() {
        var newTheme = this.currentTheme === 'dark-blue' ? 'dark-black' : 'dark-blue';
        this.applyTheme(newTheme);
    }

    applyTheme(theme) {
        document.body.classList.remove('theme-dark-blue', 'theme-dark-black');
        document.body.classList.add('theme-' + theme);
        this.currentTheme = theme;
        localStorage.setItem('fh_theme', theme);
    }

    hideLoader() {
        console.log('[APP] hideLoader called');
        var loader = document.getElementById('app-loader');
        if (loader) {
            console.log('[APP] Loader found, hiding...');
            loader.classList.add('hidden');
            setTimeout(function() { 
                loader.remove(); 
                console.log('[APP] Loader removed');
            }, 500);
        } else {
            console.log('[APP] Loader not found');
        }
    }

    showApp() {
        console.log('[APP] showApp called');
        var authScreen = document.getElementById('auth-screen');
        var mainApp = document.getElementById('main-app');
        if (authScreen) {
            authScreen.classList.add('hidden');
            console.log('[APP] auth-screen hidden');
        }
        if (mainApp) {
            mainApp.classList.remove('hidden');
            console.log('[APP] main-app shown');
        }
    }

    showAuth() {
        console.log('[APP] showAuth called');
        var mainApp = document.getElementById('main-app');
        var authScreen = document.getElementById('auth-screen');
        if (mainApp) {
            mainApp.classList.add('hidden');
            console.log('[APP] main-app hidden');
        }
        if (authScreen) {
            authScreen.classList.remove('hidden');
            console.log('[APP] auth-screen shown');
        }
    }

    async loadAddons() {
        console.log('[APP] Addons system ready');
    }

    get auth() { return this.modules.auth; }
    get transactions() { return this.modules.transactions; }
    get accounts() { return this.modules.accounts; }
    get categories() { return this.modules.categories; }
    get recurrences() { return this.modules.recurrences; }
    get goals() { return this.modules.goals; }
    get reports() { return this.modules.reports; }
    get charts() { return this.modules.charts; }
    get exporter() { return this.modules.export; }
    get sync() { return this.modules.sync; }
    get simulator() { return this.modules.simulator; }
    get alerts() { return this.modules.alerts; }
    get modals() { return this.modules.modals; }
    get settings() { return this.modules.settings; }
}

var App = new FinanceHubApp();
window.App = App;

document.addEventListener('DOMContentLoaded', function() {
    console.log('[APP] DOMContentLoaded');
    App.init();
});

export { App };