/**
 * FinanceHub Pro - Utilities
 */

export class Utils {
    // Format currency
    static currency(value, currency = 'BRL') {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency
        }).format(value || 0);
    }

    // Format date
    static date(date, format = 'short') {
        if (!date) return '';
        const d = date instanceof Date ? date : new Date(date);
        const options = {
            short: { day: '2-digit', month: '2-digit', year: 'numeric' },
            long: { day: '2-digit', month: 'long', year: 'numeric' },
            month: { month: 'short', year: 'numeric' },
            time: { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }
        };
        return d.toLocaleDateString('pt-BR', options[format] || options.short);
    }

    // Format relative time
    static relativeTime(date) {
        const d = date instanceof Date ? date : new Date(date);
        const now = new Date();
        const diff = now - d;
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        
        if (days === 0) return 'Hoje';
        if (days === 1) return 'Ontem';
        if (days < 7) return `${days} dias atrás`;
        if (days < 30) return `${Math.floor(days / 7)} semanas atrás`;
        if (days < 365) return `${Math.floor(days / 30)} meses atrás`;
        return `${Math.floor(days / 365)} anos atrás`;
    }

    // Generate unique ID
    static generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // Toast notification
    static toast(message, type = 'info', duration = 3000) {
        const container = document.getElementById('toast-container') || this.createToastContainer();
        
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${this.getToastIcon(type)}</span>
            <span class="toast-message">${message}</span>
            <button class="toast-close">×</button>
        `;
        
        container.appendChild(toast);
        
        toast.querySelector('.toast-close').addEventListener('click', () => {
            toast.classList.add('toast-exit');
            setTimeout(() => toast.remove(), 300);
        });
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.classList.add('toast-exit');
                setTimeout(() => toast.remove(), 300);
            }
        }, duration);
    }

    static createToastContainer() {
        const container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
        return container;
    }

    static getToastIcon(type) {
        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ'
        };
        return icons[type] || icons.info;
    }

    // Debounce function
    static debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // Throttle function
    static throttle(func, limit) {
        let inThrottle;
        return function(...args) {
            if (!inThrottle) {
                func.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }

    // Deep clone object
    static deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    // Get date range
    static getDateRange(period) {
        const now = new Date();
        const start = new Date();
        const end = new Date();

        switch (period) {
            case 'today':
                start.setHours(0, 0, 0, 0);
                end.setHours(23, 59, 59, 999);
                break;
            case 'week':
                start.setDate(now.getDate() - 7);
                break;
            case 'month':
                start.setMonth(now.getMonth(), 1);
                break;
            case 'quarter':
                start.setMonth(Math.floor(now.getMonth() / 3) * 3, 1);
                break;
            case 'year':
                start.setMonth(0, 1);
                break;
            case 'last-month':
                start.setMonth(now.getMonth() - 1, 1);
                end.setMonth(now.getMonth(), 0);
                break;
            case 'last-year':
                start.setFullYear(now.getFullYear() - 1, 0, 1);
                end.setFullYear(now.getFullYear() - 1, 11, 31);
                break;
            default:
                start.setMonth(now.getMonth(), 1);
        }

        return { start, end };
    }

    // Parse currency input
    static parseCurrency(value) {
        if (typeof value === 'number') return value;
        return parseFloat(value.replace(/[^\d,-]/g, '').replace(',', '.')) || 0;
    }

    // Mask currency input
    static maskCurrency(input) {
        let value = input.value.replace(/\D/g, '');
        value = (parseInt(value) / 100).toFixed(2);
        value = value.replace('.', ',');
        value = value.replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.');
        input.value = 'R$ ' + value;
    }

    // Group array by key
    static groupBy(array, key) {
        return array.reduce((result, item) => {
            const group = typeof key === 'function' ? key(item) : item[key];
            (result[group] = result[group] || []).push(item);
            return result;
        }, {});
    }

    // Sum array values
    static sumBy(array, key) {
        return array.reduce((sum, item) => sum + (parseFloat(item[key]) || 0), 0);
    }

    // Sort array
    static sortBy(array, key, order = 'asc') {
        return [...array].sort((a, b) => {
            const aVal = typeof key === 'function' ? key(a) : a[key];
            const bVal = typeof key === 'function' ? key(b) : b[key];
            
            if (aVal < bVal) return order === 'asc' ? -1 : 1;
            if (aVal > bVal) return order === 'asc' ? 1 : -1;
            return 0;
        });
    }

    // Filter by date range
    static filterByDateRange(array, dateField, start, end) {
        return array.filter(item => {
            const date = new Date(item[dateField]);
            return date >= start && date <= end;
        });
    }

    // Get months between dates
    static getMonthsBetween(start, end) {
        const months = [];
        const current = new Date(start);
        current.setDate(1);

        while (current <= end) {
            months.push(new Date(current));
            current.setMonth(current.getMonth() + 1);
        }

        return months;
    }

    // Calculate percentage
    static percentage(value, total) {
        if (!total) return 0;
        return ((value / total) * 100).toFixed(1);
    }

    // Color palette
    static colors = [
        '#d4af37', '#3498db', '#e74c3c', '#2ecc71', '#9b59b6',
        '#f39c12', '#1abc9c', '#e91e63', '#00bcd4', '#ff9800',
        '#795548', '#607d8b', '#8bc34a', '#673ab7', '#ffc107'
    ];

    static getColor(index) {
        return this.colors[index % this.colors.length];
    }

    // Local storage helpers
    static storage = {
        get(key, defaultValue = null) {
            try {
                const item = localStorage.getItem(`fh_${key}`);
                return item ? JSON.parse(item) : defaultValue;
            } catch (e) {
                return defaultValue;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem(`fh_${key}`, JSON.stringify(value));
            } catch (e) {
                console.error('Storage error:', e);
            }
        },
        remove(key) {
            localStorage.removeItem(`fh_${key}`);
        }
    };

    // Validation helpers
    static validate = {
        required(value) {
            return value !== null && value !== undefined && value !== '';
        },
        email(value) {
            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        },
        minLength(value, min) {
            return value && value.length >= min;
        },
        maxLength(value, max) {
            return !value || value.length <= max;
        },
        number(value) {
            return !isNaN(parseFloat(value)) && isFinite(value);
        },
        positive(value) {
            return this.number(value) && parseFloat(value) > 0;
        }
    };

    // Calculate financial score (0-1000)
    static calculateFinanceScore(data) {
        let score = 500; // Base score

        // Income vs Expenses ratio
        const ratio = data.income / (data.expenses || 1);
        if (ratio >= 1.5) score += 150;
        else if (ratio >= 1.2) score += 100;
        else if (ratio >= 1) score += 50;
        else score -= 100;

        // Savings rate
        const savingsRate = (data.income - data.expenses) / data.income;
        if (savingsRate >= 0.3) score += 100;
        else if (savingsRate >= 0.2) score += 70;
        else if (savingsRate >= 0.1) score += 40;
        else if (savingsRate < 0) score -= 100;

        // Bills on time
        const onTimeRate = data.onTime / (data.totalBills || 1);
        score += Math.round(onTimeRate * 100);

        // Goals progress
        if (data.goalsProgress >= 80) score += 100;
        else if (data.goalsProgress >= 50) score += 50;

        // Emergency fund
        if (data.emergencyFund >= 6) score += 50; // 6+ months
        else if (data.emergencyFund >= 3) score += 25;

        return Math.max(0, Math.min(1000, score));
    }

    // Get score label
    static getScoreLabel(score) {
        if (score >= 800) return { label: 'Excelente', color: '#2ecc71' };
        if (score >= 650) return { label: 'Bom', color: '#3498db' };
        if (score >= 500) return { label: 'Regular', color: '#f39c12' };
        if (score >= 350) return { label: 'Atenção', color: '#e67e22' };
        return { label: 'Crítico', color: '#e74c3c' };
    }

    // Export to CSV
    static exportCSV(data, filename) {
        if (!data.length) return;

        const headers = Object.keys(data[0]);
        const csv = [
            headers.join(';'),
            ...data.map(row => 
                headers.map(h => {
                    let val = row[h];
                    if (typeof val === 'string' && val.includes(';')) {
                        val = `"${val}"`;
                    }
                    return val;
                }).join(';')
            )
        ].join('\n');

        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${filename}_${this.date(new Date(), 'short').replace(/\//g, '-')}.csv`;
        link.click();
    }

    // Confirm dialog
    static async confirm(message, title = 'Confirmar') {
        return new Promise(resolve => {
            const modal = document.createElement('div');
            modal.className = 'modal-overlay active';
            modal.innerHTML = `
                <div class="modal-container confirm-dialog">
                    <div class="modal-header">
                        <h3>${title}</h3>
                    </div>
                    <div class="modal-body">
                        <p>${message}</p>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-ghost" data-action="cancel">Cancelar</button>
                        <button class="btn btn-primary" data-action="confirm">Confirmar</button>
                    </div>
                </div>
            `;

            modal.addEventListener('click', (e) => {
                const action = e.target.dataset.action;
                if (action || e.target === modal) {
                    modal.remove();
                    resolve(action === 'confirm');
                }
            });

            document.body.appendChild(modal);
        });
    }
}

// Make Utils globally available
window.Utils = Utils;