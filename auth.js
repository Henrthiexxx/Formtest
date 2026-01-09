/**
 * FinanceHub Pro - Auth Module
 */
import { FirebaseService } from './firebase-config.js';
import { Utils } from './utils.js';

export class AuthModule {
  constructor(app) {
    this.app = app;
    this.currentUser = null;
    this.userData = null;
    this._unsubAuth = null;
    this.setupAuthUI();
  }

  setupAuthUI() {
    document.getElementById('show-register')?.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('login-form')?.classList.add('hidden');
      document.getElementById('register-form')?.classList.remove('hidden');
    });

    document.getElementById('show-login')?.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('register-form')?.classList.add('hidden');
      document.getElementById('login-form')?.classList.remove('hidden');
    });

    document.getElementById('login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email')?.value || '';
      const password = document.getElementById('login-password')?.value || '';
      await this.login(email, password);
    });

    document.getElementById('register-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('register-name')?.value || '';
      const email = document.getElementById('register-email')?.value || '';
      const password = document.getElementById('register-password')?.value || '';
      const confirm = document.getElementById('register-confirm')?.value || '';

      if (password !== confirm) {
        Utils.toast('Senhas não conferem', 'error');
        return;
      }
      await this.register(name, email, password);
    });
  }

  async checkAuthState(timeoutMs = 8000) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (user) => {
        if (settled) return;
        settled = true;
        resolve(user);
      };

      // timeout: se o listener nunca chamar, não trava o app no loader
      const timer = setTimeout(() => {
        console.warn('[Auth] onAuthChange timeout -> fallback auth screen');
        this.currentUser = null;
        this.userData = null;
        this.app.showAuth();
        finish(null);
      }, timeoutMs);

      try {
        // evita múltiplos listeners se checkAuthState for chamado mais de uma vez
        try { this._unsubAuth?.(); } catch {}
        this._unsubAuth = FirebaseService.onAuthChange((user) => {
          (async () => {
            clearTimeout(timer);

            try {
              if (user) {
                this.currentUser = user;
                await this.loadUserData();
                this.updateUserUI();
                this.app.showApp();
              } else {
                this.currentUser = null;
                this.userData = null;
                this.app.showAuth();
              }
            } catch (err) {
              console.error('[Auth] callback error:', err);
              this.currentUser = null;
              this.userData = null;
              this.app.showAuth();
            } finally {
              finish(user || null);
            }
          })();
        });
      } catch (err) {
        clearTimeout(timer);
        console.error('[Auth] failed to attach onAuthChange:', err);
        this.currentUser = null;
        this.userData = null;
        this.app.showAuth();
        finish(null);
      }
    });
  }

  async login(email, password) {
    const btn = document.querySelector('#login-form button[type="submit"]');
    const originalText = btn?.textContent;

    try {
      if (btn) { btn.disabled = true; btn.textContent = 'Entrando...'; }
      await FirebaseService.login(email, password);
      Utils.toast('Login realizado com sucesso!', 'success');
    } catch (error) {
      console.error('Login error:', error);
      Utils.toast(this.getErrorMessage(error.code), 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = originalText; }
    }
  }

  async register(name, email, password) {
    const btn = document.querySelector('#register-form button[type="submit"]');
    const originalText = btn?.textContent;

    try {
      if (btn) { btn.disabled = true; btn.textContent = 'Criando conta...'; }
      await FirebaseService.register(email, password, name);
      Utils.toast('Conta criada com sucesso!', 'success');
    } catch (error) {
      console.error('Register error:', error);
      Utils.toast(this.getErrorMessage(error.code), 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = originalText; }
    }
  }

  async logout() {
    const confirmed = await Utils.confirm('Deseja sair da sua conta?', 'Sair');
    if (!confirmed) return;
    try {
      await FirebaseService.logout();
      Utils.toast('Até logo!', 'info');
    } catch (error) {
      console.error('Logout error:', error);
      Utils.toast('Erro ao sair', 'error');
    }
  }

  async loadUserData() {
    try {
      this.userData = await FirebaseService.getUserData();
      if (!this.userData || !this.userData.initialized) {
        await this.initializeUserData();
      }
    } catch (error) {
      console.error('Load user data error:', error);
    }
  }

  async initializeUserData() {
    const defaultData = {
      initialized: true,
      createdAt: new Date().toISOString(),
      settings: {
        mode: 'personal',
        theme: 'dark-blue',
        currency: 'BRL',
        autoSync: true,
        notifications: true
      }
    };
    await FirebaseService.updateUserSettings(defaultData);
    this.userData = defaultData;
  }

  updateUserUI() {
    const user = this.currentUser;
    if (!user) return;

    const avatarEl = document.querySelector('#user-menu .user-avatar');
    if (avatarEl) {
      if (user.photoURL) avatarEl.innerHTML = `<img src="${user.photoURL}" alt="Avatar">`;
      else avatarEl.textContent = (user.displayName || user.email || 'U')[0].toUpperCase();
    }

    const nameEl = document.querySelector('.user-dropdown .user-name');
    if (nameEl) nameEl.textContent = user.displayName || 'Usuário';

    const emailEl = document.querySelector('.user-dropdown .user-email');
    if (emailEl) emailEl.textContent = user.email || '';
  }

  getErrorMessage(code) {
    const messages = {
      'auth/invalid-email': 'Email inválido',
      'auth/user-disabled': 'Usuário desabilitado',
      'auth/user-not-found': 'Usuário não encontrado',
      'auth/wrong-password': 'Senha incorreta',
      'auth/email-already-in-use': 'Email já cadastrado',
      'auth/weak-password': 'Senha muito fraca (mínimo 6 caracteres)',
      'auth/network-request-failed': 'Erro de conexão',
      'auth/too-many-requests': 'Muitas tentativas. Aguarde um momento.',
      'auth/invalid-credential': 'Credenciais inválidas'
    };
    return messages[code] || 'Erro ao autenticar';
  }

  get user() { return this.currentUser; }
  get uid() { return this.currentUser?.uid; }
  get isAuthenticated() { return !!this.currentUser; }
}
