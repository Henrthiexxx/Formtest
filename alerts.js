// Alerts Module - Smart alerts and notifications
export class AlertsModule {
    constructor(app) {
        this.app = app;
        this.alerts = [];
        this.checkInterval = null;
    }

    init() {
        this.startMonitoring();
        this.checkAlerts();
    }

    // Check all alert conditions
    checkAlerts() {
        this.alerts = [];
        
        this.checkOverdueBills();
        this.checkUpcomingBills();
        this.checkBudgetLimits();
        this.checkGoalsProgress();
        this.checkLowBalance();
        this.checkRecurrences();
        
        this.updateUI();
        return this.alerts;
    }

    // Overdue bills
    checkOverdueBills() {
        const transactions = this.app.transactions?.getAll() || [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const overdue = transactions.filter(t => {
            if (t.status === 'paid') return false;
            const dueDate = new Date(t.dueDate || t.date);
            dueDate.setHours(0, 0, 0, 0);
            return dueDate < today;
        });

        if (overdue.length) {
            const total = overdue.reduce((s, t) => s + t.amount, 0);
            this.alerts.push({
                type: 'danger',
                icon: '⚠️',
                title: 'Contas Vencidas',
                message: `${overdue.length} conta(s) vencida(s) - Total: ${this.app.utils.formatCurrency(total)}`,
                action: () => this.app.showTab('expenses'),
                data: overdue
            });
        }
    }

    // Upcoming bills (next 7 days)
    checkUpcomingBills() {
        const transactions = this.app.transactions?.getAll() || [];
        const today = new Date();
        const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

        const upcoming = transactions.filter(t => {
            if (t.status === 'paid' || t.type !== 'expense') return false;
            const dueDate = new Date(t.dueDate || t.date);
            return dueDate >= today && dueDate <= nextWeek;
        });

        if (upcoming.length) {
            const total = upcoming.reduce((s, t) => s + t.amount, 0);
            this.alerts.push({
                type: 'warning',
                icon: '📅',
                title: 'Contas a Vencer',
                message: `${upcoming.length} conta(s) nos próximos 7 dias - Total: ${this.app.utils.formatCurrency(total)}`,
                action: () => this.app.showTab('expenses'),
                data: upcoming
            });
        }
    }

    // Budget limits
    checkBudgetLimits() {
        const budgets = this.app.goals?.getBudgets() || [];
        const transactions = this.app.transactions?.getAll() || [];
        
        const currentMonth = new Date().toISOString().slice(0, 7);
        const monthExpenses = transactions.filter(t => 
            t.type === 'expense' && 
            t.date.startsWith(currentMonth)
        );

        budgets.forEach(budget => {
            const spent = monthExpenses
                .filter(t => t.category === budget.category)
                .reduce((s, t) => s + t.amount, 0);
            
            const percentage = (spent / budget.limit) * 100;

            if (percentage >= 100) {
                this.alerts.push({
                    type: 'danger',
                    icon: '🚨',
                    title: 'Orçamento Estourado',
                    message: `${budget.category}: ${this.app.utils.formatCurrency(spent)} / ${this.app.utils.formatCurrency(budget.limit)} (${Math.round(percentage)}%)`,
                    action: () => this.app.showTab('goals')
                });
            } else if (percentage >= 80) {
                this.alerts.push({
                    type: 'warning',
                    icon: '⚡',
                    title: 'Orçamento no Limite',
                    message: `${budget.category}: ${Math.round(percentage)}% utilizado`,
                    action: () => this.app.showTab('goals')
                });
            }
        });
    }

    // Goals progress
    checkGoalsProgress() {
        const goals = this.app.goals?.getAll() || [];
        
        goals.forEach(goal => {
            if (!goal.deadline) return;
            
            const deadline = new Date(goal.deadline);
            const today = new Date();
            const daysLeft = Math.ceil((deadline - today) / (1000 * 60 * 60 * 24));
            const progress = (goal.current / goal.target) * 100;

            if (daysLeft <= 0 && progress < 100) {
                this.alerts.push({
                    type: 'danger',
                    icon: '🎯',
                    title: 'Meta Vencida',
                    message: `"${goal.name}" venceu - ${Math.round(progress)}% concluído`,
                    action: () => this.app.showTab('goals')
                });
            } else if (daysLeft <= 30 && progress < 50) {
                this.alerts.push({
                    type: 'warning',
                    icon: '🎯',
                    title: 'Meta em Risco',
                    message: `"${goal.name}": ${daysLeft} dias restantes, apenas ${Math.round(progress)}% concluído`,
                    action: () => this.app.showTab('goals')
                });
            }
        });
    }

    // Low balance
    checkLowBalance() {
        const accounts = this.app.accounts?.getAll() || [];
        const settings = this.app.settings?.getAll() || {};
        const minBalance = settings.lowBalanceAlert || 100;

        accounts.forEach(account => {
            if (account.type === 'credit') return; // Skip credit cards
            
            if (account.balance < minBalance && account.balance >= 0) {
                this.alerts.push({
                    type: 'warning',
                    icon: '💰',
                    title: 'Saldo Baixo',
                    message: `${account.name}: ${this.app.utils.formatCurrency(account.balance)}`,
                    action: () => this.app.showTab('accounts')
                });
            } else if (account.balance < 0) {
                this.alerts.push({
                    type: 'danger',
                    icon: '💸',
                    title: 'Saldo Negativo',
                    message: `${account.name}: ${this.app.utils.formatCurrency(account.balance)}`,
                    action: () => this.app.showTab('accounts')
                });
            }
        });
    }

    // Recurrences due
    checkRecurrences() {
        const recurrences = this.app.recurrences?.getAll() || [];
        const today = new Date();

        recurrences.forEach(rec => {
            if (!rec.active) return;
            
            const nextDue = new Date(rec.nextDue);
            const daysUntil = Math.ceil((nextDue - today) / (1000 * 60 * 60 * 24));

            if (daysUntil <= 0) {
                this.alerts.push({
                    type: 'info',
                    icon: '🔄',
                    title: 'Recorrência Pendente',
                    message: `"${rec.description}" precisa ser processada`,
                    action: () => this.app.showTab('recurrences')
                });
            } else if (daysUntil <= 3) {
                this.alerts.push({
                    type: 'info',
                    icon: '🔄',
                    title: 'Recorrência Próxima',
                    message: `"${rec.description}" em ${daysUntil} dia(s)`,
                    action: () => this.app.showTab('recurrences')
                });
            }
        });
    }

    // Update UI
    updateUI() {
        const container = document.getElementById('alerts-container');
        if (!container) return;

        if (!this.alerts.length) {
            container.innerHTML = '<p class="empty-state">Nenhum alerta no momento 👍</p>';
            return;
        }

        container.innerHTML = this.alerts.map((alert, i) => `
            <div class="alert-item ${alert.type}" data-index="${i}">
                <span class="alert-icon">${alert.icon}</span>
                <div class="alert-content">
                    <strong>${alert.title}</strong>
                    <p>${alert.message}</p>
                </div>
                <button class="btn-ghost" onclick="app.alerts.handleAction(${i})">Ver</button>
            </div>
        `).join('');
    }

    handleAction(index) {
        const alert = this.alerts[index];
        if (alert?.action) alert.action();
    }

    // Monitoring
    startMonitoring(interval = 300000) { // 5 minutes
        this.stopMonitoring();
        this.checkInterval = setInterval(() => this.checkAlerts(), interval);
    }

    stopMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
    }

    // Get alerts by type
    getByType(type) {
        return this.alerts.filter(a => a.type === type);
    }

    // Count alerts
    getCount() {
        return {
            total: this.alerts.length,
            danger: this.alerts.filter(a => a.type === 'danger').length,
            warning: this.alerts.filter(a => a.type === 'warning').length,
            info: this.alerts.filter(a => a.type === 'info').length
        };
    }

    // Show browser notification
    async showNotification(title, body) {
        if (!('Notification' in window)) return;

        if (Notification.permission === 'default') {
            await Notification.requestPermission();
        }

        if (Notification.permission === 'granted') {
            new Notification(title, {
                body,
                icon: '/favicon.ico',
                badge: '/favicon.ico'
            });
        }
    }

    // Cleanup
    destroy() {
        this.stopMonitoring();
    }
}
