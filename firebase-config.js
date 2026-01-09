/**
 * Firebase Configuration & Service
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js';
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    updateProfile
} from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js';
import { 
    getFirestore, 
    collection, 
    doc, 
    setDoc, 
    getDoc, 
    getDocs,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    limit,
    onSnapshot,
    serverTimestamp,
    writeBatch
} from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

const firebaseConfig = {
    apiKey: "AIzaSyDUK1fhIKDKKGtxbJ4eyVyfmwOmDiUWtNk",
    authDomain: "fazzopdv.firebaseapp.com",
    databaseURL: "https://fazzopdv-default-rtdb.firebaseio.com",
    projectId: "fazzopdv",
    storageBucket: "fazzopdv.firebasestorage.app",
    messagingSenderId: "622552990650",
    appId: "1:622552990650:web:4d83241bf97804a6825383",
    measurementId: "G-06BS62B0JS"
};

class FirebaseServiceClass {
    constructor() {
        this.app = null;
        this.auth = null;
        this.db = null;
        this.currentUser = null;
        this.unsubscribers = [];
    }

    async init() {
        try {
            this.app = initializeApp(firebaseConfig);
            this.auth = getAuth(this.app);
            this.db = getFirestore(this.app);
            console.log('Firebase initialized');
            return true;
        } catch (error) {
            console.error('Firebase init error:', error);
            throw error;
        }
    }

    // Auth methods
    async login(email, password) {
        const result = await signInWithEmailAndPassword(this.auth, email, password);
        this.currentUser = result.user;
        return result.user;
    }

    async register(email, password, displayName) {
        const result = await createUserWithEmailAndPassword(this.auth, email, password);
        await updateProfile(result.user, { displayName });
        
        // Create user document
        await this.createUserDocument(result.user);
        
        this.currentUser = result.user;
        return result.user;
    }

    async logout() {
        this.cleanupListeners();
        await signOut(this.auth);
        this.currentUser = null;
    }

    onAuthChange(callback) {
        return onAuthStateChanged(this.auth, (user) => {
            this.currentUser = user;
            callback(user);
        });
    }

    async createUserDocument(user) {
        const userRef = doc(this.db, 'users', user.uid);
        const userDoc = await getDoc(userRef);
        
        if (!userDoc.exists()) {
            await setDoc(userRef, {
                email: user.email,
                displayName: user.displayName || '',
                createdAt: serverTimestamp(),
                settings: {
                    theme: 'dark-blue',
                    autoSync: true,
                    glassOpacity: 70
                }
            });

            // Create default categories
            await this.createDefaultData(user.uid);
        }
    }

    async createDefaultData(userId) {
        const batch = writeBatch(this.db);

        // Default expense categories
        const expenseCategories = [
            { name: 'Alimentação', color: '#ef4444', icon: '🍔' },
            { name: 'Transporte', color: '#f97316', icon: '🚗' },
            { name: 'Moradia', color: '#eab308', icon: '🏠' },
            { name: 'Saúde', color: '#22c55e', icon: '💊' },
            { name: 'Educação', color: '#3b82f6', icon: '📚' },
            { name: 'Lazer', color: '#8b5cf6', icon: '🎮' },
            { name: 'Vestuário', color: '#ec4899', icon: '👕' },
            { name: 'Serviços', color: '#06b6d4', icon: '⚡' },
            { name: 'Outros', color: '#6b7280', icon: '📦' }
        ];

        expenseCategories.forEach(cat => {
            const ref = doc(collection(this.db, `users/${userId}/expenseCategories`));
            batch.set(ref, { ...cat, createdAt: serverTimestamp() });
        });

        // Default income categories
        const incomeCategories = [
            { name: 'Salário', color: '#22c55e', icon: '💰' },
            { name: 'Freelance', color: '#3b82f6', icon: '💼' },
            { name: 'Investimentos', color: '#f59e0b', icon: '📈' },
            { name: 'Vendas', color: '#8b5cf6', icon: '🛒' },
            { name: 'Outros', color: '#6b7280', icon: '💵' }
        ];

        incomeCategories.forEach(cat => {
            const ref = doc(collection(this.db, `users/${userId}/incomeCategories`));
            batch.set(ref, { ...cat, createdAt: serverTimestamp() });
        });

        // Default accounts
        const defaultAccounts = [
            { name: 'Carteira', type: 'cash', icon: '💵', balance: 0, color: '#22c55e' },
            { name: 'Banco', type: 'bank', icon: '🏦', balance: 0, color: '#3b82f6' },
            { name: 'Cartão de Crédito', type: 'credit', icon: '💳', balance: 0, color: '#ef4444' }
        ];

        defaultAccounts.forEach(acc => {
            const ref = doc(collection(this.db, `users/${userId}/accounts`));
            batch.set(ref, { ...acc, createdAt: serverTimestamp() });
        });

        await batch.commit();
    }

    // Firestore methods
    getUserPath() {
        if (!this.currentUser) throw new Error('User not authenticated');
        return `users/${this.currentUser.uid}`;
    }

    async getCollection(collectionName, conditions = [], orderByField = null, limitCount = null) {
        const colRef = collection(this.db, `${this.getUserPath()}/${collectionName}`);
        let q = colRef;

        if (conditions.length > 0 || orderByField || limitCount) {
            const constraints = [];
            
            conditions.forEach(cond => {
                constraints.push(where(cond.field, cond.operator, cond.value));
            });

            if (orderByField) {
                constraints.push(orderBy(orderByField.field, orderByField.direction || 'desc'));
            }

            if (limitCount) {
                constraints.push(limit(limitCount));
            }

            q = query(colRef, ...constraints);
        }

        const snapshot = await getDocs(q);
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }

    async getDocument(collectionName, docId) {
        const docRef = doc(this.db, `${this.getUserPath()}/${collectionName}`, docId);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
            return { id: docSnap.id, ...docSnap.data() };
        }
        return null;
    }

    async addDocument(collectionName, data) {
        const colRef = collection(this.db, `${this.getUserPath()}/${collectionName}`);
        const docRef = doc(colRef);
        await setDoc(docRef, {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
        });
        return docRef.id;
    }

    async updateDocument(collectionName, docId, data) {
        const docRef = doc(this.db, `${this.getUserPath()}/${collectionName}`, docId);
        await updateDoc(docRef, {
            ...data,
            updatedAt: serverTimestamp()
        });
    }

    async deleteDocument(collectionName, docId) {
        const docRef = doc(this.db, `${this.getUserPath()}/${collectionName}`, docId);
        await deleteDoc(docRef);
    }

    async batchWrite(operations) {
        const batch = writeBatch(this.db);
        
        operations.forEach(op => {
            const docRef = doc(this.db, `${this.getUserPath()}/${op.collection}`, op.id || doc(collection(this.db, `${this.getUserPath()}/${op.collection}`)).id);
            
            switch(op.type) {
                case 'set':
                    batch.set(docRef, { ...op.data, updatedAt: serverTimestamp() });
                    break;
                case 'update':
                    batch.update(docRef, { ...op.data, updatedAt: serverTimestamp() });
                    break;
                case 'delete':
                    batch.delete(docRef);
                    break;
            }
        });

        await batch.commit();
    }

    subscribeToCollection(collectionName, callback, conditions = []) {
        const colRef = collection(this.db, `${this.getUserPath()}/${collectionName}`);
        let q = colRef;

        if (conditions.length > 0) {
            const constraints = conditions.map(c => where(c.field, c.operator, c.value));
            q = query(colRef, ...constraints);
        }

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            callback(data);
        });

        this.unsubscribers.push(unsubscribe);
        return unsubscribe;
    }

    cleanupListeners() {
        this.unsubscribers.forEach(unsub => unsub());
        this.unsubscribers = [];
    }

    // User settings
    async getUserSettings() {
        const userRef = doc(this.db, 'users', this.currentUser.uid);
        const userDoc = await getDoc(userRef);
        return userDoc.exists() ? userDoc.data().settings : null;
    }

    async updateUserSettings(settings) {
        const userRef = doc(this.db, 'users', this.currentUser.uid);
        await updateDoc(userRef, { settings });
    }
}

export const FirebaseService = new FirebaseServiceClass();
