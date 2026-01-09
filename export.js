// Export Module - CSV, PDF, XLSX export functionality
export class ExportModule {
    constructor(app) {
        this.app = app;
    }

    // Export to CSV
    toCSV(data, filename = 'export.csv') {
        if (!data || !data.length) {
            this.app.showToast('Nenhum dado para exportar', 'warning');
            return;
        }

        const headers = Object.keys(data[0]);
        const csvContent = [
            headers.join(';'),
            ...data.map(row => headers.map(h => {
                let val = row[h] ?? '';
                if (typeof val === 'string' && (val.includes(';') || val.includes('"') || val.includes('\n'))) {
                    val = `"${val.replace(/"/g, '""')}"`;
                }
                return val;
            }).join(';'))
        ].join('\n');

        const BOM = '\uFEFF';
        const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
        this.downloadBlob(blob, filename);
        this.app.showToast('CSV exportado com sucesso!', 'success');
    }

    // Export to PDF using jsPDF
    async toPDF(config) {
        const { jsPDF } = window.jspdf;
        if (!jsPDF) {
            this.app.showToast('Biblioteca jsPDF não carregada', 'error');
            return;
        }

        const doc = new jsPDF();
        const { title, subtitle, data, columns, filename = 'relatorio.pdf' } = config;

        // Header
        doc.setFillColor(10, 22, 40);
        doc.rect(0, 0, 210, 40, 'F');
        
        doc.setTextColor(212, 175, 55);
        doc.setFontSize(20);
        doc.text(title || 'FinanceHub Pro', 105, 20, { align: 'center' });
        
        if (subtitle) {
            doc.setFontSize(12);
            doc.setTextColor(150, 150, 150);
            doc.text(subtitle, 105, 30, { align: 'center' });
        }

        // Date
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 105, 50, { align: 'center' });

        // Table
        if (data && data.length && columns) {
            doc.autoTable({
                startY: 60,
                head: [columns.map(c => c.header)],
                body: data.map(row => columns.map(c => {
                    const val = row[c.key];
                    if (c.format === 'currency') return this.app.utils.formatCurrency(val);
                    if (c.format === 'date') return this.app.utils.formatDate(val);
                    return val ?? '';
                })),
                theme: 'grid',
                headStyles: {
                    fillColor: [10, 22, 40],
                    textColor: [212, 175, 55],
                    fontStyle: 'bold'
                },
                alternateRowStyles: { fillColor: [245, 245, 245] },
                styles: { fontSize: 9 }
            });
        }

        // Summary
        if (config.summary) {
            const finalY = doc.lastAutoTable?.finalY || 60;
            doc.setFontSize(12);
            doc.setTextColor(0, 0, 0);
            
            let y = finalY + 15;
            config.summary.forEach(item => {
                doc.setFont(undefined, 'bold');
                doc.text(`${item.label}: `, 14, y);
                doc.setFont(undefined, 'normal');
                doc.setTextColor(item.color || [0, 0, 0]);
                doc.text(item.value, 60, y);
                doc.setTextColor(0, 0, 0);
                y += 8;
            });
        }

        // Footer
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.text(`Página ${i} de ${pageCount}`, 105, 290, { align: 'center' });
            doc.text('FinanceHub Pro', 14, 290);
        }

        doc.save(filename);
        this.app.showToast('PDF exportado com sucesso!', 'success');
    }

    // Export to XLSX using SheetJS
    toXLSX(sheetsData, filename = 'export.xlsx') {
        const XLSX = window.XLSX;
        if (!XLSX) {
            this.app.showToast('Biblioteca XLSX não carregada', 'error');
            return;
        }

        const wb = XLSX.utils.book_new();

        if (Array.isArray(sheetsData)) {
            sheetsData.forEach(({ name, data }) => {
                const ws = XLSX.utils.json_to_sheet(data);
                this.autoFitColumns(ws, data);
                XLSX.utils.book_append_sheet(wb, ws, name.substring(0, 31));
            });
        } else {
            const ws = XLSX.utils.json_to_sheet(sheetsData);
            this.autoFitColumns(ws, sheetsData);
            XLSX.utils.book_append_sheet(wb, ws, 'Dados');
        }

        XLSX.writeFile(wb, filename);
        this.app.showToast('Excel exportado com sucesso!', 'success');
    }

    autoFitColumns(ws, data) {
        if (!data.length) return;
        const cols = Object.keys(data[0]).map(key => {
            const maxLen = Math.max(
                key.length,
                ...data.map(row => String(row[key] ?? '').length)
            );
            return { wch: Math.min(maxLen + 2, 50) };
        });
        ws['!cols'] = cols;
    }

    // Export transactions
    exportTransactions(type = 'all', format = 'csv') {
        const transactions = this.app.transactions?.getAll() || [];
        let filtered = transactions;

        if (type === 'expense') filtered = transactions.filter(t => t.type === 'expense');
        if (type === 'income') filtered = transactions.filter(t => t.type === 'income');

        const data = filtered.map(t => ({
            'Data': this.app.utils.formatDate(t.date),
            'Tipo': t.type === 'expense' ? 'Despesa' : 'Receita',
            'Descrição': t.description,
            'Categoria': t.category,
            'Valor': t.amount,
            'Conta': t.account,
            'Status': t.status === 'paid' ? 'Pago' : 'Pendente',
            'Tags': (t.tags || []).join(', ')
        }));

        const filename = `transacoes_${type}_${this.getDateStr()}`;

        if (format === 'csv') this.toCSV(data, `${filename}.csv`);
        else if (format === 'xlsx') this.toXLSX(data, `${filename}.xlsx`);
        else if (format === 'pdf') {
            this.toPDF({
                title: 'Relatório de Transações',
                subtitle: type === 'expense' ? 'Despesas' : type === 'income' ? 'Receitas' : 'Todas',
                data,
                columns: [
                    { key: 'Data', header: 'Data' },
                    { key: 'Descrição', header: 'Descrição' },
                    { key: 'Categoria', header: 'Categoria' },
                    { key: 'Valor', header: 'Valor', format: 'currency' },
                    { key: 'Status', header: 'Status' }
                ],
                filename: `${filename}.pdf`
            });
        }
    }

    // Export full report
    exportFullReport() {
        const transactions = this.app.transactions?.getAll() || [];
        const accounts = this.app.accounts?.getAll() || [];
        const goals = this.app.goals?.getAll() || [];

        const expenses = transactions.filter(t => t.type === 'expense');
        const income = transactions.filter(t => t.type === 'income');
        const totalExpenses = expenses.reduce((s, t) => s + t.amount, 0);
        const totalIncome = income.reduce((s, t) => s + t.amount, 0);

        this.toXLSX([
            {
                name: 'Resumo',
                data: [{
                    'Total Receitas': totalIncome,
                    'Total Despesas': totalExpenses,
                    'Saldo': totalIncome - totalExpenses,
                    'Qtd Transações': transactions.length
                }]
            },
            {
                name: 'Despesas',
                data: expenses.map(t => ({
                    Data: this.app.utils.formatDate(t.date),
                    Descrição: t.description,
                    Categoria: t.category,
                    Valor: t.amount,
                    Conta: t.account
                }))
            },
            {
                name: 'Receitas',
                data: income.map(t => ({
                    Data: this.app.utils.formatDate(t.date),
                    Descrição: t.description,
                    Categoria: t.category,
                    Valor: t.amount,
                    Conta: t.account
                }))
            },
            {
                name: 'Contas',
                data: accounts.map(a => ({
                    Nome: a.name,
                    Tipo: a.type,
                    Saldo: a.balance
                }))
            },
            {
                name: 'Metas',
                data: goals.map(g => ({
                    Nome: g.name,
                    Alvo: g.target,
                    Atual: g.current,
                    Progresso: `${Math.round((g.current / g.target) * 100)}%`
                }))
            }
        ], `relatorio_completo_${this.getDateStr()}.xlsx`);
    }

    // Backup all data
    exportBackup() {
        const backup = {
            version: '1.0',
            exportDate: new Date().toISOString(),
            data: {
                transactions: this.app.transactions?.getAll() || [],
                accounts: this.app.accounts?.getAll() || [],
                categories: this.app.categories?.getAll() || {},
                goals: this.app.goals?.getAll() || [],
                recurrences: this.app.recurrences?.getAll() || [],
                settings: this.app.settings?.getAll() || {}
            }
        };

        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        this.downloadBlob(blob, `financehub_backup_${this.getDateStr()}.json`);
        this.app.showToast('Backup exportado com sucesso!', 'success');
    }

    // Helper methods
    downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    getDateStr() {
        return new Date().toISOString().split('T')[0].replace(/-/g, '');
    }
}
