/**
 * FinanceHub Pro - Categories Module
 */

import { FirebaseService } from './firebase-config.js';
import { Utils } from './utils.js';

export class CategoriesModule {
    constructor(app) {
        this.app = app;
        this.expenseCategories = [];
        this.incomeCategories = [];
        this.costCenters = [];
        this.projects = [];
        this.setupListeners();
    }

    setupListeners() {
        document.getElementById('btn-new-expense-category')?.addEventListener('click', () => {
            this.app.modules.modals.openCategory('expense');
        });

        document.getElementById('btn-new-income-category')?.addEventListener('click', () => {
            this.app.modules.modals.openCategory('income');
        });

        document.getElementById('modal-category')?.querySelector('form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveCategory();
        });
    }

    async load() {
        try {
            const uid = this.app.modules.auth.uid;
            if (!uid) return;

            const [expense, income, centers, projects] = await Promise.all([
                FirebaseService.getCollection(`users/${uid}/expenseCategories`),
                FirebaseService.getCollection(`users/${uid}/incomeCategories`),
                FirebaseService.getCollection(`users/${uid}/costCenters`),
                FirebaseService.getCollection(`users/${uid}/projects`)
            ]);

            this.expenseCategories = expense;
            this.incomeCategories = income;
            this.costCenters = centers;
            this.projects = projects;

            // Initialize defaults if empty
            if (this.expenseCategories.length === 0) {
                await this.initDefaults('expense');
            }
            if (this.incomeCategories.length === 0) {
                await this.initDefaults('income');
            }

            this.updateSelects();
        } catch (error) {
            console.error('Load categories error:', error);
        }
    }

    async initDefaults(type) {
        const uid = this.app.modules.auth.uid;
        const collection = type === 'expense' ? 'expenseCategories' : 'incomeCategories';
        
        const defaults = type === 'expense' ? [
            { name: 'Alimentação', icon: '🍽️', color: '#e74c3c' },
            { name: 'Transporte', icon: '🚗', color: '#3498db' },
            { name: 'Moradia', icon: '🏠', color: '#9b59b6' },
            { name: 'Saúde', icon: '💊', color: '#2ecc71' },
            { name: 'Educação', icon: '📚', color: '#f39c12' },
            { name: 'Lazer', icon: '🎮', color: '#e91e63' },
            { name: 'Vestuário', icon: '👕', color: '#00bcd4' },
            { name: 'Serviços', icon: '🔧', color: '#607d8b' },
            { name: 'Outros', icon: '📦', color: '#795548' }
        ] : [
            { name: 'Salário', icon: '💼', color: '#2ecc71' },
            { name: 'Freelance', icon: '💻', color: '#3498db' },
            { name: 'Investimentos', icon: '📈', color: '#9b59b6' },
            { name: 'Vendas', icon: '🛒', color: '#f39c12' },
            { name: 'Outros', icon: '💰', color: '#607d8b' }
        ];

        for (const cat of defaults) {
            await FirebaseService.addDocument(`users/${uid}/${collection}`, {
                ...cat,
                createdAt: new Date().toISOString()
            });
        }

        await this.load();
    }

    async saveCategory() {
        const modal = document.getElementById('modal-category');
        const data = this.app.modules.modals.getFormData(modal);

        if (!Utils.validate.required(data.name)) {
            Utils.toast('Informe o nome da categoria', 'warning');
            return;
        }

        try {
            const uid = this.app.modules.auth.uid;
            const collection = data.type === 'expense' ? 'expenseCategories' : 'incomeCategories';
            
            const category = {
                name: data.name,
                icon: data.icon || '📁',
                color: data.color || '#607d8b',
                budget: Utils.parseCurrency(data.budget),
                updatedAt: new Date().toISOString()
            };

            if (!category.createdAt) {
                category.createdAt = new Date().toISOString();
            }

            if (data.id) {
                await FirebaseService.updateDocument(`users/${uid}/${collection}`, data.id, category);
            } else {
                await FirebaseService.addDocument(`users/${uid}/${collection}`, category);
            }

            Utils.toast('Categoria salva!', 'success');
            this.app.modules.modals.closeAll();
            this.load();
        } catch (error) {
            console.error('Save category error:', error);
            Utils.toast('Erro ao salvar categoria', 'error');
        }
    }

    async deleteCategory(type, id) {
        const confirmed = await Utils.confirm('Deseja excluir esta categoria?', 'Excluir');
        if (!confirmed) return;

        try {
            const uid = this.app.modules.auth.uid;
            const collection = type === 'expense' ? 'expenseCategories' : 'incomeCategories';
            
            await FirebaseService.deleteDocument(`users/${uid}/${collection}`, id);
            Utils.toast('Categoria excluída', 'success');
            this.load();
        } catch (error) {
            console.error('Delete category error:', error);
            Utils.toast('Erro ao excluir categoria', 'error');
        }
    }

    async saveCostCenter(data) {
        const uid = this.app.modules.auth.uid;
        
        if (data.id) {
            await FirebaseService.updateDocument(`users/${uid}/costCenters`, data.id, data);
        } else {
            await FirebaseService.addDocument(`users/${uid}/costCenters`, {
                ...data,
                createdAt: new Date().toISOString()
            });
        }

        this.load();
    }

    async saveProject(data) {
        const uid = this.app.modules.auth.uid;
        
        if (data.id) {
            await FirebaseService.updateDocument(`users/${uid}/projects`, data.id, data);
        } else {
            await FirebaseService.addDocument(`users/${uid}/projects`, {
                ...data,
                createdAt: new Date().toISOString()
            });
        }

        this.load();
    }

    renderExpenseCategories() {
        const container = document.getElementById('expense-categories-list');
        if (!container) return;

        container.innerHTML = this.expenseCategories.map(cat => `
            <div class="category-item" data-id="${cat.id}">
                <span class="category-icon" style="background: ${cat.color}">${cat.icon}</span>
                <span class="category-name">${cat.name}</span>
                ${cat.budget ? `<span class="category-budget">${Utils.currency(cat.budget)}/mês</span>` : ''}
                <div class="category-actions">
                    <button class="btn-icon" onclick="App.categories.editCategory('expense', '${cat.id}')">✏️</button>
                    <button class="btn-icon" onclick="App.categories.deleteCategory('expense', '${cat.id}')">🗑️</button>
                </div>
            </div>
        `).join('');
    }

    renderIncomeCategories() {
        const container = document.getElementById('income-categories-list');
        if (!container) return;

        container.innerHTML = this.incomeCategories.map(cat => `
            <div class="category-item" data-id="${cat.id}">
                <span class="category-icon" style="background: ${cat.color}">${cat.icon}</span>
                <span class="category-name">${cat.name}</span>
                <div class="category-actions">
                    <button class="btn-icon" onclick="App.categories.editCategory('income', '${cat.id}')">✏️</button>
                    <button class="btn-icon" onclick="App.categories.deleteCategory('income', '${cat.id}')">🗑️</button>
                </div>
            </div>
        `).join('');
    }

    editCategory(type, id) {
        const list = type === 'expense' ? this.expenseCategories : this.incomeCategories;
        const category = list.find(c => c.id === id);
        if (category) {
            this.app.modules.modals.openCategory(type, category);
        }
    }

    updateSelects() {
        // Expense category selects
        document.querySelectorAll('select[data-expense-categories]').forEach(select => {
            const currentValue = select.value;
            select.innerHTML = `
                <option value="">Todas</option>
                ${this.expenseCategories.map(c => `
                    <option value="${c.name}" ${c.name === currentValue ? 'selected' : ''}>${c.icon} ${c.name}</option>
                `).join('')}
            `;
        });

        // Income category selects
        document.querySelectorAll('select[data-income-categories]').forEach(select => {
            const currentValue = select.value;
            select.innerHTML = `
                <option value="">Todas</option>
                ${this.incomeCategories.map(c => `
                    <option value="${c.name}" ${c.name === currentValue ? 'selected' : ''}>${c.icon} ${c.name}</option>
                `).join('')}
            `;
        });

        // Cost center selects
        document.querySelectorAll('select[data-cost-centers]').forEach(select => {
            const currentValue = select.value;
            select.innerHTML = `
                <option value="">Nenhum</option>
                ${this.costCenters.map(c => `
                    <option value="${c.id}" ${c.id === currentValue ? 'selected' : ''}>${c.name}</option>
                `).join('')}
            `;
        });

        // Project selects
        document.querySelectorAll('select[data-projects]').forEach(select => {
            const currentValue = select.value;
            select.innerHTML = `
                <option value="">Nenhum</option>
                ${this.projects.map(p => `
                    <option value="${p.id}" ${p.id === currentValue ? 'selected' : ''}>${p.name}</option>
                `).join('')}
            `;
        });
    }

    getExpenseByName(name) {
        return this.expenseCategories.find(c => c.name === name);
    }

    getIncomeByName(name) {
        return this.incomeCategories.find(c => c.name === name);
    }

    getBudgets() {
        return this.expenseCategories
            .filter(c => c.budget > 0)
            .map(c => ({
                category: c.name,
                budget: c.budget,
                color: c.color,
                icon: c.icon
            }));
    }
}

window.CategoriesModule = CategoriesModule;
