/**
 * Sincronización automática en la nube con Firebase Firestore (opcional).
 * Solo se activa si el entorno define __firebase_config.
 */
(async function initCloudSync() {
    if (typeof __firebase_config === 'undefined' || !__firebase_config) return;

    try {
        const [
            { initializeApp },
            { getAuth, signInAnonymously, signInWithCustomToken },
            { getFirestore, doc, setDoc, onSnapshot }
        ] = await Promise.all([
            import('https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js'),
            import('https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js'),
            import('https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js')
        ]);

        const firebaseConfig = JSON.parse(__firebase_config);
        const appId = typeof __app_id !== 'undefined' ? __app_id : 'golden-club-app';
        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const db = getFirestore(app);

        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
            await signInWithCustomToken(auth, __initial_auth_token);
        } else {
            await signInAnonymously(auth);
        }

        const user = auth.currentUser;
        if (!user) return;

        const storeDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'storeState', 'catalogMain');

        window.syncStateToCloud = async function () {
            if (!auth.currentUser) return;
            try {
                const badge = document.getElementById('cloud-sync-badge');
                if (badge) badge.textContent = 'Guardando en la nube...';
                await setDoc(storeDocRef, {
                    perfumesJson: JSON.stringify(loadPerfumesCatalog()),
                    countsJson: JSON.stringify(getAllSelectionCounts()),
                    updatedAt: Date.now()
                }, { merge: true });
                if (badge) badge.textContent = '✓ Guardado en la nube';
            } catch (err) {}
        };

        onSnapshot(storeDocRef, (snapshot) => {
            if (!snapshot.exists()) {
                window.syncStateToCloud();
                return;
            }
            const data = snapshot.data();
            if (data && data.perfumesJson) {
                try {
                    const remotePerfumes = normalizePerfumesList(JSON.parse(data.perfumesJson));
                    if (remotePerfumes.length > 0) {
                        savePerfumesCatalog(remotePerfumes);
                        renderCatalog();
                        if (typeof resyncCartAfterCatalogRefresh === 'function') {
                            resyncCartAfterCatalogRefresh();
                        }
                    }
                } catch (e) {}
            }
            if (data && data.countsJson) {
                try {
                    localStorage.setItem(COUNTS_STORAGE_KEY, data.countsJson);
                    updateMostChosenBadge();
                } catch (e) {}
            }
        }, (error) => {
            console.warn('Cloud sync listener notice:', error);
        });
    } catch (e) {
        console.warn('Local persistence active.');
    }
})();
