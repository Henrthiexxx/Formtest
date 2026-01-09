/**
 * FinanceHub Pro - Accounts Module
 */

import { FirebaseService } from './firebase-config.js';
import { Utils } from './utils.js';

export class AccountsModule {
    constructor(app) {
        this.app = app;
        this.accounts = [];
        this.transfers = [];
        this.setupListeners();
    }

    setupListeners() {
        document.getElementById('btn-new-account')?.addEventListener('click', () => {
            this.app.modules.modals.openAccount();
        });

        document.getElementById('btn-transfer')?.addEventListener('click', () => {
            this.app.modules.modals.openTransfer();
        });

        document.getElementById('modal-account')?.querySelector('form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveAccount();
        });

        document.getElementById('modal-transfer')?.querySelector('form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveTransfer();
        });
    }

    async load() {
        try {
            const uid = this.app.modules.auth.uid;
            if (!uid) return;

            this.accounts = await FirebaseService.getCollection(`users/${uid}/accounts`);
            this.transfers = await FirebaseService.getCollection(`users/${uid}/transfers`, [], ['date', 'desc'], 20);

            this.render();
            this.renderTransfers();
            this.app.modules.charts?.updateAccountCharts(this.accounts);
            this.updateAccountSelects();
        } catch (error) {
            console.error('Load accounts error:', error);
            Utils.toast('Erro ao carregar contas', 'error');
        }
    }

    async saveAccount() {
        const modal = document.getElementById('modal-account');
        const data = this.app.modules.modals.getFormData(modal);

        if (!Utils.validate.required(data.name)) {
            Utils.toast('Informe o nome da conta', 'warning');
            return;
        }

        try {
            const uid = this.app.modules.auth.uid;

            const account = {
                ...data,
                balance: Utils.parseCurrency(data.balance),
                initialBalance: Utils.parseCurrency(data.initialBalance || data.balance),
                updatedAt: new Date().toISOString()
            };

            if (!account.createdAt) {
                account.createdAt = new Date().toISOString();
            }

            if (data.id) {
                await FirebaseService.updateDocument(`users/${uid}/accounts`, data.id, account);
            } else {
                await FirebaseService.addDocument(`users/${uid}/accounts`, account);
            }

            Utils.toast('Conta salva!', 'success');
            this.app.modules.modals.closeAll();
            this.load();
        } catch (error) {
            console.error('Save account error:', error);
            Utils.toast('Erro ao salvar conta', 'error');
        }
    }

    async saveTransfer() {
        const modal = document.getElementById('modal-transfer');
        const data = this.app.modules.modals.getFormData(modal);

        if (!data.fromAccount || !data.toAccount || !Utils.validate.positive(data.amount)) {
            Utils.toast('Preencha todos os campos', 'warning');
            return;
        }

        if (data.fromAccount === data.toAccount) {
            Utils.toast('Contas devem ser diferentes', 'warning');
            return;
        }

        try {
            const uid = this.app.modules.auth.uid;
            const amount = Utils.parseCurrency(data.amount);

            await FirebaseService.addDocument(`users/${uid}/transfers`, {
                fromAccount: data.fromAccount,
                toAccount: data.toAccount,
                amount,
                date: data.date || new Date().toISOString().split('T')[0],
                description: data.description || 'Transferência entre contas',
                createdAt: new Date().toISOString()
            });

            const fromAcc = this.accounts.find(a => a.id === data.fromAccount);
            const toAcc = this.accounts.find(a => a.id === data.toAccount);

            if (fromAcc) {
                await FirebaseService.updateDocument(`users/${uid}/accounts`, data.fromAccount, {
                    balance: (fromAcc.balance || 0) - amount,
                    updatedAt: new Date().toISOString()
                });
            }

            if (toAcc) {
                await FirebaseService.updateDocument(`users/${uid}/accounts`, data.toAccount, {
                    balance: (toAcc.balance || 0) + amount,
                    updatedAt: new Date().toISOString()
                });
            }

            Utils.toast('Transferência realizada!', 'success');
            this.app.modules.modals.closeAll();
            this.load();
        } catch (error) {
            console.error('Save transfer error:', error);
            Utils.toast('Erro ao transferir', 'error');
        }
    }

    async deleteAccount(id) {
        const confirmed = await Utils.confirm('Deseja excluir esta conta?', 'Excluir');
        if (!confirmed) return;

        try {
            const uid = this.app.modules.auth.uid;
            await FirebaseService.deleteDocument(`users/${uid}/accounts`, id);
            Utils.toast('Conta excluída', 'success');
            this.load();
        } catch (error) {
            console.error('Delete account error:', error);
            Utils.toast('Erro ao excluir conta', 'error');
        }
    }

    render() {
        const grid = document.getElementById('accounts-grid');
        if (!grid) return;

        const total = Utils.sumBy(this.accounts, 'balance');

        if (this.accounts.length === 0) {
            grid.innerHTML = `
                <div class="empty-state">
                    <span class="empty-icon">💳</span>
                    <p>Nenhuma conta cadastrada</p>
                </div>
            `;
        } else {
            grid.innerHTML = this.accounts.map(account => `
                <div class="account-card glass-panel ${account.balance < 0 ? 'negative' : ''}" data-id="${account.id}">
                    <div class="account-icon">${this.getAccountIcon(account.type)}</div>
                    <div class="account-info">
                        <h4>${account.name}</h4>
                        <span class="account-type">${this.getAccountTypeLabel(account.type)}</span>
                    </div>
                    <div class="account-balance ${account.balance < 0 ? 'text-expense' : 'text-income'}">
                        ${Utils.currency(account.balance)}
                    </div>
                    <div class="account-actions">
                        <button class="btn-icon" onclick="App.accounts.editAccount('${account.id}')" title="Editar">✏️</button>
                        <button class="btn-icon" onclick="App.accounts.deleteAccount('${account.id}')" title="Excluir">🗑️</button>
                    </div>
                </div>
            `).join('');
        }

        // Update total (sem optional chaining no lado esquerdo)
        const totalEl = document.getElementById('accounts-total');
        if (totalEl) totalEl.textContent = Utils.currency(total);
    }

    renderTransfers() {
        const tbody = document.getElementById('transfers-table-body');
        if (!tbody) return;

        if (this.transfers.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="empty-state">Nenhuma transferência</td></tr>`;
            return;
        }

        tbody.innerHTML = this.transfers.map(t => {
            const from = this.accounts.find(a => a.id === t.fromAccount);
            const to = this.accounts.find(a => a.id === t.toAccount);
            return `
                <tr>
                    <td>${Utils.date(t.date)}</td>
                    <td>${from?.name || 'Conta removida'}</td>
                    <td>${to?.name || 'Conta removida'}</td>
                    <td>${Utils.currency(t.amount)}</td>
                    <td>${t.description || '-'}</td>
                </tr>
            `;
        }).join('');
    }

    editAccount(id) {
        const account = this.accounts.find(a => a.id === id);
        if (account) {
            this.app.modules.modals.openAccount(account);
        }
    }

    updateAccountSelects() {
        document.querySelectorAll('select[data-accounts]').forEach(select => {
            const currentValue = select.value;
            select.innerHTML = `
                <option value="">Selecione...</option>
                ${this.accounts.map(a => `
                    <option value="${a.id}" ${a.id === currentValue ? 'selected' : ''}>${a.name}</option>
                `).join('')}
            `;
        });
    }

    getAccountIcon(type) {
        const icons = {
            cash: '💵',
            bank: '🏦',
            credit: '💳',
            digital: '📱',
            investment: '📈',
            savings: '🏧'
        };
        return icons[type] || '💰';
    }

    getAccountTypeLabel(type) {
        const labels = {
            cash: 'Dinheiro',
            bank: 'Conta Bancária',
            credit: 'Cartão de Crédito',
            digital: 'Carteira Digital',
            investment: 'Investimento',
            savings: 'Poupança'
        };
        return labels[type] || 'Outros';
    }

    getTotal() {
        return Utils.sumBy(this.accounts, 'balance');
    }

    getByType(type) {
        return this.accounts.filter(a => a.type === type);
    }
}

window.AccountsModule = AccountsModule;
