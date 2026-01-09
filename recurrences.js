/**
 * FinanceHub Pro - Recurrences Module
 */

import { FirebaseService } from './firebase-config.js';
import { Utils } from './utils.js';

export class RecurrencesModule {
    constructor(app) {
        this.app = app;
        this.recurrences = [];
        this.setupListeners();
    }

    setupListeners() {
        document.getElementById('btn-new-recurrence')?.addEventListener('click', () => {
            this.app.modules.modals.openRecurrence();
        });

        document.getElementById('modal-recurrence')?.querySelector('form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveRecurrence();
        });
    }

    async load() {
        try {
            const uid = this.app.modules.auth.uid;
            if (!uid) return;

            this.recurrences = await FirebaseService.getCollection(`users/${uid}/recurrences`);
            this.render();
            this.renderSummary();

            // Process pending recurrences
            await this.processPending();
        } catch (error) {
            console.error('Load recurrences error:', error);
            Utils.toast('Erro ao carregar recorrências', 'error');
        }
    }

    async saveRecurrence() {
        const modal = document.getElementById('modal-recurrence');
        const data = this.app.modules.modals.getFormData(modal);

        if (!Utils.validate.required(data.description) || !Utils.validate.positive(data.amount)) {
            Utils.toast('Preencha os campos obrigatórios', 'warning');
            return;
        }

        try {
            const uid = this.app.modules.auth.uid;

            const recurrence = {
                ...data,
                amount: Utils.parseCurrency(data.amount),
                mode: this.app.currentMode,
                active: true,
                nextDate: this.calculateNextDate(data.startDate, data.frequency),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            if (data.id) {
                await FirebaseService.updateDocument(`users/${uid}/recurrences`, data.id, recurrence);
            } else {
                await FirebaseService.addDocument(`users/${uid}/recurrences`, recurrence);
            }

            Utils.toast('Recorrência salva!', 'success');
            this.app.modules.modals.closeAll();
            this.load();
        } catch (error) {
            console.error('Save recurrence error:', error);
            Utils.toast('Erro ao salvar recorrência', 'error');
        }
    }

    async deleteRecurrence(id) {
        const confirmed = await Utils.confirm('Deseja excluir esta recorrência?', 'Excluir');
        if (!confirmed) return;

        try {
            const uid = this.app.modules.auth.uid;
            await FirebaseService.deleteDocument(`users/${uid}/recurrences`, id);
            Utils.toast('Recorrência excluída', 'success');
            this.load();
        } catch (error) {
            console.error('Delete recurrence error:', error);
            Utils.toast('Erro ao excluir', 'error');
        }
    }

    async toggleRecurrence(id) {
        try {
            const uid = this.app.modules.auth.uid;
            const recurrence = this.recurrences.find(r => r.id === id);

            if (recurrence) {
                await FirebaseService.updateDocument(`users/${uid}/recurrences`, id, {
                    active: !recurrence.active,
                    updatedAt: new Date().toISOString()
                });
                Utils.toast(recurrence.active ? 'Recorrência pausada' : 'Recorrência ativada', 'info');
                this.load();
            }
        } catch (error) {
            console.error('Toggle recurrence error:', error);
        }
    }

    async processPending() {
        const uid = this.app.modules.auth.uid;
        if (!uid) return;

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        for (const rec of this.recurrences) {
            if (!rec.active) continue;

            const nextDate = new Date(rec.nextDate);
            nextDate.setHours(0, 0, 0, 0);

            // If next date is today or past, create transaction
            if (nextDate <= today) {
                const collection = rec.type === 'expense' ? 'expenses' : 'income';

                // Create transaction
                await FirebaseService.addDocument(`users/${uid}/${collection}`, {
                    description: rec.description,
                    amount: rec.amount,
                    category: rec.category,
                    account: rec.account,
                    date: rec.nextDate,
                    status: 'pending',
                    recurrenceId: rec.id,
                    mode: rec.mode,
                    createdAt: new Date().toISOString()
                });

                // Update next date
                const newNextDate = this.calculateNextDate(rec.nextDate, rec.frequency);

                // Check end date
                if (rec.endDate && new Date(newNextDate) > new Date(rec.endDate)) {
                    await FirebaseService.updateDocument(`users/${uid}/recurrences`, rec.id, {
                        active: false,
                        updatedAt: new Date().toISOString()
                    });
                } else {
                    await FirebaseService.updateDocument(`users/${uid}/recurrences`, rec.id, {
                        nextDate: newNextDate,
                        lastProcessed: new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                    });
                }
            }
        }
    }

    calculateNextDate(fromDate, frequency) {
        const date = new Date(fromDate);

        switch (frequency) {
            case 'daily':
                date.setDate(date.getDate() + 1);
                break;
            case 'weekly':
                date.setDate(date.getDate() + 7);
                break;
            case 'biweekly':
                date.setDate(date.getDate() + 14);
                break;
            case 'monthly':
                date.setMonth(date.getMonth() + 1);
                break;
            case 'quarterly':
                date.setMonth(date.getMonth() + 3);
                break;
            case 'semiannual':
                date.setMonth(date.getMonth() + 6);
                break;
            case 'yearly':
                date.setFullYear(date.getFullYear() + 1);
                break;
            default:
                date.setMonth(date.getMonth() + 1);
        }

        return date.toISOString().split('T')[0];
    }

    render() {
        const tbody = document.getElementById('recurrences-table-body');
        if (!tbody) return;

        const filtered = this.recurrences.filter(r => r.mode === this.app.currentMode || !r.mode);

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="8" class="empty-state">
                    <span class="empty-icon">🔄</span>
                    <p>Nenhuma recorrência cadastrada</p>
                </td></tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(rec => `
            <tr data-id="${rec.id}" class="${!rec.active ? 'inactive' : ''}">
                <td>${rec.description}</td>
                <td>
                    <span class="badge ${rec.type === 'expense' ? 'badge-expense' : 'badge-income'}">
                        ${rec.type === 'expense' ? 'Despesa' : 'Receita'}
                    </span>
                </td>
                <td class="${rec.type === 'expense' ? 'text-expense' : 'text-income'}">
                    ${Utils.currency(rec.amount)}
                </td>
                <td>${this.getFrequencyLabel(rec.frequency)}</td>
                <td>${Utils.date(rec.nextDate)}</td>
                <td>${rec.endDate ? Utils.date(rec.endDate) : 'Sem fim'}</td>
                <td>
                    <span class="status-badge status-${rec.active ? 'active' : 'paused'}">
                        ${rec.active ? 'Ativo' : 'Pausado'}
                    </span>
                </td>
                <td class="actions">
                    <button class="btn-icon" onclick="App.recurrences.toggleRecurrence('${rec.id}')" title="${rec.active ? 'Pausar' : 'Ativar'}">
                        ${rec.active ? '⏸️' : '▶️'}
                    </button>
                    <button class="btn-icon" onclick="App.recurrences.editRecurrence('${rec.id}')" title="Editar">✏️</button>
                    <button class="btn-icon" onclick="App.recurrences.deleteRecurrence('${rec.id}')" title="Excluir">🗑️</button>
                </td>
            </tr>
        `).join('');
    }

    renderSummary() {
        const active = this.recurrences.filter(r => r.active && (r.mode === this.app.currentMode || !r.mode));

        const monthlyExpenses = active
            .filter(r => r.type === 'expense')
            .reduce((sum, r) => sum + this.getMonthlyValue(r.amount, r.frequency), 0);

        const monthlyIncome = active
            .filter(r => r.type === 'income')
            .reduce((sum, r) => sum + this.getMonthlyValue(r.amount, r.frequency), 0);

        // Atualizações (sem optional chaining no lado esquerdo)
        const expensesEl = document.getElementById('recurring-expenses');
        if (expensesEl) expensesEl.textContent = Utils.currency(monthlyExpenses);

        const incomeEl = document.getElementById('recurring-income');
        if (incomeEl) incomeEl.textContent = Utils.currency(monthlyIncome);

        const balanceEl = document.getElementById('recurring-balance');
        if (balanceEl) balanceEl.textContent = Utils.currency(monthlyIncome - monthlyExpenses);

        const countEl = document.getElementById('recurring-count');
        if (countEl) countEl.textContent = active.length;
    }

    getMonthlyValue(amount, frequency) {
        const multipliers = {
            daily: 30,
            weekly: 4.33,
            biweekly: 2.17,
            monthly: 1,
            quarterly: 0.33,
            semiannual: 0.17,
            yearly: 0.083
        };
        return amount * (multipliers[frequency] || 1);
    }

    getFrequencyLabel(frequency) {
        const labels = {
            daily: 'Diário',
            weekly: 'Semanal',
            biweekly: 'Quinzenal',
            monthly: 'Mensal',
            quarterly: 'Trimestral',
            semiannual: 'Semestral',
            yearly: 'Anual'
        };
        return labels[frequency] || 'Mensal';
    }

    editRecurrence(id) {
        const recurrence = this.recurrences.find(r => r.id === id);
        if (recurrence) {
            this.app.modules.modals.openRecurrence(recurrence);
        }
    }

    getUpcoming(days = 7) {
        const today = new Date();
        const limit = new Date();
        limit.setDate(limit.getDate() + days);

        return this.recurrences
            .filter(r => r.active && (r.mode === this.app.currentMode || !r.mode))
            .filter(r => {
                const next = new Date(r.nextDate);
                return next >= today && next <= limit;
            })
            .sort((a, b) => new Date(a.nextDate) - new Date(b.nextDate));
    }
}

window.RecurrencesModule = RecurrencesModule;
