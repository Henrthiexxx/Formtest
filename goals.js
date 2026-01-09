/**
 * FinanceHub Pro - Goals Module
 */

import { FirebaseService } from './firebase-config.js';
import { Utils } from './utils.js';

export class GoalsModule {
    constructor(app) {
        this.app = app;
        this.goals = [];
        this.budgets = [];
        this.setupListeners();
    }

    setupListeners() {
        document.getElementById('btn-new-goal')?.addEventListener('click', () => {
            this.app.modules.modals.openGoal();
        });

        document.getElementById('modal-goal')?.querySelector('form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveGoal();
        });
    }

    async load() {
        try {
            const uid = this.app.modules.auth.uid;
            if (!uid) return;

            this.goals = await FirebaseService.getCollection(`users/${uid}/goals`);
            this.render();
            this.renderBudgets();
        } catch (error) {
            console.error('Load goals error:', error);
            Utils.toast('Erro ao carregar metas', 'error');
        }
    }

    async saveGoal() {
        const modal = document.getElementById('modal-goal');
        const data = this.app.modules.modals.getFormData(modal);

        if (!Utils.validate.required(data.name) || !Utils.validate.positive(data.targetAmount)) {
            Utils.toast('Preencha os campos obrigatórios', 'warning');
            return;
        }

        try {
            const uid = this.app.modules.auth.uid;
            
            const goal = {
                ...data,
                targetAmount: Utils.parseCurrency(data.targetAmount),
                currentAmount: Utils.parseCurrency(data.currentAmount || 0),
                mode: this.app.currentMode,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            if (data.id) {
                await FirebaseService.updateDocument(`users/${uid}/goals`, data.id, goal);
            } else {
                await FirebaseService.addDocument(`users/${uid}/goals`, goal);
            }

            Utils.toast('Meta salva!', 'success');
            this.app.modules.modals.closeAll();
            this.load();
        } catch (error) {
            console.error('Save goal error:', error);
            Utils.toast('Erro ao salvar meta', 'error');
        }
    }

    async deleteGoal(id) {
        const confirmed = await Utils.confirm('Deseja excluir esta meta?', 'Excluir');
        if (!confirmed) return;

        try {
            const uid = this.app.modules.auth.uid;
            await FirebaseService.deleteDocument(`users/${uid}/goals`, id);
            Utils.toast('Meta excluída', 'success');
            this.load();
        } catch (error) {
            console.error('Delete goal error:', error);
            Utils.toast('Erro ao excluir meta', 'error');
        }
    }

    async addToGoal(id, amount) {
        try {
            const uid = this.app.modules.auth.uid;
            const goal = this.goals.find(g => g.id === id);
            
            if (goal) {
                const newAmount = (goal.currentAmount || 0) + amount;
                await FirebaseService.updateDocument(`users/${uid}/goals`, id, {
                    currentAmount: newAmount,
                    updatedAt: new Date().toISOString()
                });

                if (newAmount >= goal.targetAmount) {
                    Utils.toast('🎉 Meta alcançada!', 'success');
                } else {
                    Utils.toast('Valor adicionado à meta', 'success');
                }

                this.load();
            }
        } catch (error) {
            console.error('Add to goal error:', error);
            Utils.toast('Erro ao atualizar meta', 'error');
        }
    }

    render() {
        const grid = document.getElementById('goals-grid');
        if (!grid) return;

        const filtered = this.goals.filter(g => g.mode === this.app.currentMode || !g.mode);

        if (filtered.length === 0) {
            grid.innerHTML = `
                <div class="empty-state">
                    <span class="empty-icon">🎯</span>
                    <p>Nenhuma meta cadastrada</p>
                </div>
            `;
            return;
        }

        grid.innerHTML = filtered.map(goal => {
            const progress = goal.targetAmount > 0 
                ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100) 
                : 0;
            const remaining = goal.targetAmount - goal.currentAmount;
            const isComplete = progress >= 100;

            return `
                <div class="goal-card glass-panel ${isComplete ? 'complete' : ''}" data-id="${goal.id}">
                    <div class="goal-header">
                        <span class="goal-icon">${goal.icon || '🎯'}</span>
                        <h4>${goal.name}</h4>
                        ${isComplete ? '<span class="goal-badge">✓ Alcançada</span>' : ''}
                    </div>
                    <div class="goal-progress">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${progress}%"></div>
                        </div>
                        <div class="progress-info">
                            <span>${Utils.currency(goal.currentAmount)}</span>
                            <span>${progress.toFixed(0)}%</span>
                            <span>${Utils.currency(goal.targetAmount)}</span>
                        </div>
                    </div>
                    <div class="goal-details">
                        ${goal.deadline ? `
                            <div class="goal-deadline">
                                <span>📅 ${Utils.date(goal.deadline)}</span>
                                <span>${this.getDaysRemaining(goal.deadline)} dias</span>
                            </div>
                        ` : ''}
                        ${!isComplete ? `
                            <div class="goal-remaining">
                                Faltam ${Utils.currency(remaining)}
                            </div>
                        ` : ''}
                    </div>
                    <div class="goal-actions">
                        <button class="btn btn-primary btn-sm" onclick="App.goals.showAddForm('${goal.id}')" ${isComplete ? 'disabled' : ''}>
                            + Adicionar
                        </button>
                        <button class="btn btn-ghost btn-sm" onclick="App.goals.editGoal('${goal.id}')">Editar</button>
                        <button class="btn btn-ghost btn-sm" onclick="App.goals.deleteGoal('${goal.id}')">Excluir</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderBudgets() {
        const container = document.getElementById('budgets-container');
        if (!container) return;

        const budgets = this.app.modules.categories?.getBudgets() || [];
        
        if (budgets.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>Configure orçamentos por categoria nas configurações</p>
                </div>
            `;
            return;
        }

        // Get current month expenses by category
        const expenses = this.app.modules.transactions?.expenses || [];
        const range = Utils.getDateRange('month');
        const monthExpenses = Utils.filterByDateRange(expenses, 'date', range.start, range.end);
        const byCategory = Utils.groupBy(monthExpenses, 'category');

        container.innerHTML = budgets.map(budget => {
            const spent = Utils.sumBy(byCategory[budget.category] || [], 'amount');
            const progress = budget.budget > 0 ? Math.min(100, (spent / budget.budget) * 100) : 0;
            const remaining = budget.budget - spent;
            const isOver = spent > budget.budget;

            return `
                <div class="budget-item ${isOver ? 'over-budget' : ''}">
                    <div class="budget-header">
                        <span class="budget-icon" style="background: ${budget.color}">${budget.icon}</span>
                        <span class="budget-name">${budget.category}</span>
                        ${isOver ? '<span class="budget-warning">⚠️</span>' : ''}
                    </div>
                    <div class="budget-progress">
                        <div class="progress-bar">
                            <div class="progress-fill ${isOver ? 'over' : ''}" style="width: ${Math.min(progress, 100)}%"></div>
                        </div>
                    </div>
                    <div class="budget-info">
                        <span>${Utils.currency(spent)} / ${Utils.currency(budget.budget)}</span>
                        <span class="${remaining < 0 ? 'text-expense' : 'text-income'}">
                            ${remaining >= 0 ? `Restam ${Utils.currency(remaining)}` : `Excedido ${Utils.currency(Math.abs(remaining))}`}
                        </span>
                    </div>
                </div>
            `;
        }).join('');
    }

    showAddForm(goalId) {
        const amount = prompt('Valor a adicionar:');
        if (amount) {
            const value = Utils.parseCurrency(amount);
            if (value > 0) {
                this.addToGoal(goalId, value);
            }
        }
    }

    editGoal(id) {
        const goal = this.goals.find(g => g.id === id);
        if (goal) {
            this.app.modules.modals.openGoal(goal);
        }
    }

    getDaysRemaining(deadline) {
        const now = new Date();
        const end = new Date(deadline);
        const diff = end - now;
        return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    }

    getProgress() {
        const total = this.goals.length;
        const complete = this.goals.filter(g => g.currentAmount >= g.targetAmount).length;
        return total > 0 ? (complete / total) * 100 : 0;
    }

    getTotalSaved() {
        return Utils.sumBy(this.goals, 'currentAmount');
    }

    getTotalTarget() {
        return Utils.sumBy(this.goals, 'targetAmount');
    }
}

window.GoalsModule = GoalsModule;
