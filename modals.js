/**
 * FinanceHub Pro - Modals Module
 */

import { Utils } from './utils.js';

export class ModalsModule {
    constructor(app) {
        this.app = app;
        this.activeModals = [];
        this.setupModals();
    }

    setupModals() {
        // Close modal on overlay click
        document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
            if (e.target.id === 'modal-overlay') {
                this.closeAll();
            }
        });

        // Close buttons
        document.querySelectorAll('.modal-close, [data-modal-close]').forEach(btn => {
            btn.addEventListener('click', () => this.closeAll());
        });
    }

    open(modalId, data = {}) {
        const overlay = document.getElementById('modal-overlay');
        const modal = document.getElementById(modalId);
        
        if (!overlay || !modal) return;

        // Populate data if provided
        if (data.populate) {
            this.populateForm(modal, data.populate);
        }

        // Set modal title
        if (data.title) {
            const titleEl = modal.querySelector('.modal-title');
            if (titleEl) titleEl.textContent = data.title;
        }

        overlay.classList.add('active');
        modal.classList.remove('hidden');
        modal.classList.add('active');
        
        this.activeModals.push(modalId);

        // Focus first input
        setTimeout(() => {
            const firstInput = modal.querySelector('input:not([type="hidden"]), select, textarea');
            firstInput?.focus();
        }, 100);

        return modal;
    }

    close(modalId) {
        const overlay = document.getElementById('modal-overlay');
        const modal = document.getElementById(modalId);

        if (modal) {
            modal.classList.remove('active');
            modal.classList.add('hidden');
        }

        this.activeModals = this.activeModals.filter(id => id !== modalId);

        if (this.activeModals.length === 0 && overlay) {
            overlay.classList.remove('active');
        }
    }

    closeAll() {
        const overlay = document.getElementById('modal-overlay');
        
        this.activeModals.forEach(modalId => {
            const modal = document.getElementById(modalId);
            if (modal) {
                modal.classList.remove('active');
                modal.classList.add('hidden');
            }
        });

        this.activeModals = [];
        overlay?.classList.remove('active');
    }

    populateForm(modal, data) {
        Object.entries(data).forEach(([key, value]) => {
            const field = modal.querySelector(`[name="${key}"], #${key}`);
            if (field) {
                if (field.type === 'checkbox') {
                    field.checked = !!value;
                } else if (field.type === 'radio') {
                    const radio = modal.querySelector(`[name="${key}"][value="${value}"]`);
                    if (radio) radio.checked = true;
                } else {
                    field.value = value;
                }
            }
        });
    }

    getFormData(modal) {
        const form = modal.querySelector('form') || modal;
        const data = {};
        
        form.querySelectorAll('input, select, textarea').forEach(field => {
            const name = field.name || field.id;
            if (!name) return;

            if (field.type === 'checkbox') {
                data[name] = field.checked;
            } else if (field.type === 'radio') {
                if (field.checked) data[name] = field.value;
            } else if (field.type === 'number') {
                data[name] = parseFloat(field.value) || 0;
            } else {
                data[name] = field.value;
            }
        });

        return data;
    }

    clearForm(modal) {
        const form = modal.querySelector('form') || modal;
        form.querySelectorAll('input, select, textarea').forEach(field => {
            if (field.type === 'checkbox' || field.type === 'radio') {
                field.checked = false;
            } else if (field.type !== 'hidden') {
                field.value = '';
            }
        });
    }

    // Dynamic modal creation
    create(config) {
        const { id, title, content, footer, size = 'medium' } = config;
        
        const modal = document.createElement('div');
        modal.id = id;
        modal.className = `modal modal-${size} hidden`;
        modal.innerHTML = `
            <div class="modal-header">
                <h3 class="modal-title">${title}</h3>
                <button class="modal-close" data-modal-close>×</button>
            </div>
            <div class="modal-body">${content}</div>
            ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
        `;

        modal.querySelector('.modal-close').addEventListener('click', () => this.close(id));
        
        document.getElementById('modal-overlay')?.appendChild(modal);
        return modal;
    }

    // Specific modal openers
    openTransaction(type, data = null) {
        const modalId = type === 'expense' ? 'modal-expense' : 'modal-income';
        const title = data ? 
            (type === 'expense' ? 'Editar Despesa' : 'Editar Receita') :
            (type === 'expense' ? 'Nova Despesa' : 'Nova Receita');

        this.open(modalId, {
            title,
            populate: data || { date: new Date().toISOString().split('T')[0] }
        });
    }

    openAccount(data = null) {
        this.open('modal-account', {
            title: data ? 'Editar Conta' : 'Nova Conta',
            populate: data
        });
    }

    openGoal(data = null) {
        this.open('modal-goal', {
            title: data ? 'Editar Meta' : 'Nova Meta',
            populate: data
        });
    }

    openCategory(type, data = null) {
        this.open('modal-category', {
            title: data ? 'Editar Categoria' : 'Nova Categoria',
            populate: { ...data, type }
        });
    }

    openTransfer(data = null) {
        this.open('modal-transfer', {
            title: 'Nova Transferência',
            populate: data || { date: new Date().toISOString().split('T')[0] }
        });
    }

    openRecurrence(data = null) {
        this.open('modal-recurrence', {
            title: data ? 'Editar Recorrência' : 'Nova Recorrência',
            populate: data
        });
    }

    openProduct(data = null) {
        this.open('modal-product', {
            title: data ? 'Editar Produto/Serviço' : 'Novo Produto/Serviço',
            populate: data
        });
    }
}
