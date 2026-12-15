// Extra interface languages: German (de), Spanish (es), Pulaar (ff) and Wolof (wo).
// Arabic, French and English live in data.js.
// Pulaar and Wolof are a FIRST VERSION to be checked by native speakers.
// Any key missing here falls back to French (ff, wo) or English (de, es).

export const LANGS = [
  ['ar', 'العربية'], ['fr', 'Français'], ['en', 'English'], ['de', 'Deutsch'],
  ['es', 'Español'], ['ff', 'Pulaar'], ['wo', 'Wolof']
];
export const LOCALE = { ar: 'ar-MR', fr: 'fr-FR', en: 'en-GB', de: 'de-DE', es: 'es-ES', ff: 'fr-FR', wo: 'fr-FR' };
export const FALLBACK = { de: 'en', es: 'en', ff: 'fr', wo: 'fr' };

// Names used by categories, extra fields and place names, keyed by their French text.
export const NAMES = {
  // categories
  'Voitures': { de: 'Autos', es: 'Coches', ff: 'Otooji', wo: 'Oto yi' },
  'Immobilier': { de: 'Immobilien', es: 'Inmuebles', ff: 'Cuuɗi e leyɗe', wo: 'Kër ak suuf' },
  'Téléphones': { de: 'Handys', es: 'Teléfonos', ff: 'Telefonji', wo: 'Telefon yi' },
  'Électronique': { de: 'Elektronik', es: 'Electrónica', ff: 'Elektoronik', wo: 'Elektoronik' },
  'Maison & meubles': { de: 'Haus & Möbel', es: 'Hogar y muebles', ff: 'Galle e kaɓirɗe', wo: 'Kër ak meebal' },
  'Mode': { de: 'Mode', es: 'Moda', ff: 'Comci', wo: 'Yére' },
  'Bétail & animaux': { de: 'Vieh & Tiere', es: 'Ganado y animales', ff: 'Jawdi e kulle', wo: 'Jur ak mala' },
  'Emploi': { de: 'Jobs', es: 'Empleo', ff: 'Golle', wo: 'Liggéey' },
  'Services': { de: 'Dienstleistungen', es: 'Servicios', ff: 'Sarwisaaji', wo: 'Sarwiis' },
  'Pièces auto': { de: 'Autoteile', es: 'Recambios', ff: 'Pees oto', wo: 'Pees oto' },
  'Divers': { de: 'Sonstiges', es: 'Otros', ff: 'Goɗɗe', wo: 'Yeneen' },
  // extra field labels
  'Année': { de: 'Baujahr', es: 'Año', ff: 'Hitaande', wo: 'At' },
  'Kilométrage': { de: 'Kilometerstand', es: 'Kilometraje', ff: 'Kilomeeteruuji', wo: 'Kilomeetar' },
  'Carburant': { de: 'Kraftstoff', es: 'Combustible', ff: 'Carburant', wo: 'Carburant' },
  'Boîte': { de: 'Getriebe', es: 'Cambio', ff: 'Bwaat', wo: 'Bwaat' },
  'Type d’offre': { de: 'Angebotsart', es: 'Tipo de oferta', ff: 'Yeeyde walla luubde', wo: 'Jaay walla luwe' },
  'Pièces': { de: 'Zimmer', es: 'Habitaciones', ff: 'Cuuɗi', wo: 'Néeg' },
  'Surface (m²)': { de: 'Fläche (m²)', es: 'Superficie (m²)', ff: 'Yaajeende (m²)', wo: 'Yaatuwaay (m²)' },
  'État': { de: 'Zustand', es: 'Estado', ff: 'Ngonka', wo: 'Melo' },
  // extra field options
  'Diesel': { de: 'Diesel', es: 'Diésel', ff: 'Gasuwal', wo: 'Gasuwal' },
  'Essence': { de: 'Benzin', es: 'Gasolina', ff: 'Esaas', wo: 'Esaans' },
  'Hybride': { de: 'Hybrid', es: 'Híbrido', ff: 'Ibrid', wo: 'Ibrid' },
  'Électrique': { de: 'Elektro', es: 'Eléctrico', ff: 'Kuuraŋ', wo: 'Kuuraŋ' },
  'Manuelle': { de: 'Schaltgetriebe', es: 'Manual', ff: 'Juuɗe', wo: 'Loxo' },
  'Automatique': { de: 'Automatik', es: 'Automático', ff: 'Otomatik', wo: 'Otomatik' },
  'À vendre': { de: 'Zu verkaufen', es: 'En venta', ff: 'Ko yeeyetee', wo: 'Ñu ngi koy jaay' },
  'À louer': { de: 'Zu vermieten', es: 'En alquiler', ff: 'Ko luubetee', wo: 'Ñu ngi koy luwe' },
  'Neuf': { de: 'Neu', es: 'Nuevo', ff: 'Kesum', wo: 'Bees' },
  'Occasion': { de: 'Gebraucht', es: 'Usado', ff: 'Huutoraaɗum', wo: 'Jëfandikuwoon' },
  // place names that are words, not proper names
  'Centre-ville': { de: 'Stadtzentrum', es: 'Centro', ff: 'Hakkunde wuro', wo: 'Digg dëkk bi' },
  'Cité SNIM': { de: 'SNIM-Siedlung', es: 'Barrio SNIM', ff: 'Kartiye SNIM', wo: 'Gox SNIM' }
};

export const ROOMS = { ar: 'غرف', fr: 'pièces', en: 'rooms', de: 'Zimmer', es: 'habitaciones', ff: 'cuuɗi', wo: 'néeg' };

export const T_EXTRA = {
de: {pw:'Passwort',pwNew:'Wähle ein Passwort (mindestens 6 Buchstaben oder Ziffern)',pwChange:'Neues Passwort (optional)',e_pw:'Das Passwort braucht mindestens 6 Buchstaben oder Ziffern.',e_login:'Telefonnummer oder Passwort falsch.',e_pwSet:'Passwort konnte nicht gespeichert werden, versuche es noch einmal.',forgot:'Passwort vergessen?',toUp:'Noch kein Konto? Jetzt erstellen',toIn:'Schon ein Konto? Anmelden',upT:'Konto erstellen',resetT:'Neues Passwort',inNote:'Melde dich mit deiner Telefonnummer und deinem Passwort an. Konto erstellt, bevor es Passwörter gab? Tippe auf „Passwort vergessen?“, um eins festzulegen.',upNote:'Wir schicken dir einmal einen Code, um deine Nummer zu bestätigen.',resetNote:'Wir schicken dir einen Code, um zu prüfen, dass es deine Nummer ist. Dann wird dein neues Passwort gespeichert.',pwSaved:'Passwort gespeichert',pwShow:'Passwort anzeigen',pwHide:'Passwort verbergen',phoneNum:'Telefonnummer',login:'Anmelden',loginNote:'Gib deine Telefonnummer ein, wir schicken dir einen Code per SMS. Wenn du mit dieser Nummer schon ein Konto hast, wirst du wieder angemeldet.',welcomeBack:'Willkommen zurück!',
phT:'Wer darf meine Telefonnummer sehen?',phShow:'Meine Nummer zeigen (Anruf und WhatsApp)',phHide:'Meine Nummer verbergen, nur Nachrichten',phNote:'Gilt für alle deine Anzeigen. Du kannst es auch pro Anzeige ändern.',
verified:'Bestätigte Nummer',verifiedT:'Telefonnummer per SMS-Code bestätigt',showNum:'Nummer anzeigen',safetyT:'Sicher kaufen und verkaufen',tip1:'Triff den Verkäufer an einem öffentlichen Ort, bei Tageslicht.',tip2:'Prüfe den Artikel gründlich, bevor du bezahlst.',tip3:'Zahle nie im Voraus und gib nie deinen SMS-Code weiter.',e_limit:'Limit erreicht, bitte versuche es später noch einmal.',privacyL:'Datenschutz',
theme:'Darstellung',dark:'Dunkel',light:'Hell (Tag)',toDark:'Dunkler Modus',toLight:'Tagmodus',edit:'Bearbeiten',editT:'Anzeige bearbeiten',saveEd:'Änderungen speichern',updated:'Deine Anzeige wurde aktualisiert',
report:'Diese Anzeige melden',repT:'Anzeige melden',r_scam:'Betrug',r_sold:'Schon verkauft oder nicht verfügbar',r_cat:'Falsche Kategorie oder falscher Preis',r_bad:'Anstößiger oder verbotener Inhalt',r_other:'Anderer Grund',r_note:'Details (optional)',r_send:'Meldung senden',r_pick:'Wähle einen Grund.',reported:'Danke, die Meldung wurde gesendet. Die Anzeige ist für dich jetzt ausgeblendet.',
f_photos:'Fotos (bis zu 5, das erste ist das Titelbild)',maxPh:'Höchstens 5 Fotos',cover:'Titelbild',anyx:'Alle',e_year:'Ungültiges Jahr.',privNote:'Teile in Nachrichten nie Passwörter oder Bankdaten.',you:'Du',msgs:'Nachrichten',msg:'Verkäufer anschreiben',noChats:'Noch keine Unterhaltungen. Öffne eine Anzeige und tippe auf „Verkäufer anschreiben“.',typeMsg:'Nachricht schreiben…',send:'Senden',
showPh:'Meine Nummer in der Anzeige zeigen',onlyChat:'Dieser Verkäufer möchte per Nachricht kontaktiert werden.',chatOff:'Nachrichten funktionieren nur in der Online-Version.',demoChat:'Beispielanzeige: Niemand wird antworten.',e_send:'Senden fehlgeschlagen, versuche es noch einmal.',about:'Zur Anzeige: ',copied:'Nummer kopiert',
w_t:'Willkommen bei SoukMR',w_s:'Kaufen und verkaufen in deinem Viertel: Nouakchott, Nouadhibou, Zouérate und ganz Mauretanien.',w_create:'Anmelden oder Konto erstellen',w_browse:'Erst stöbern',signup:'Anmelden oder Konto erstellen',signupBtn:'Mein Konto erstellen',created:'Konto erstellt, willkommen!',delAcc:'Mein Konto löschen',accDel:'Konto gelöscht',
home:'Start',sell:'Verkaufen',acc:'Konto',sector:'Viertel',alls:'Alle Viertel',f_sector:'Viertel',acc_t:'Mein Konto',acc_note:'Speichere deine Angaben einmal, sie werden in jede Anzeige eingetragen.',saveProf:'Speichern',profSaved:'Konto gespeichert',lang:'Sprache',
myCount:n=>n+(n==1?' Anzeige':' Anzeigen')+' online',sellerAds:'Alle Anzeigen dieses Verkäufers',sellerT:n=>'Anzeigen von '+n,needAcc:'Erstelle zuerst dein Konto',mine:'Meine Anzeigen',favs:'Favoriten',post:'Anzeige aufgeben',find:'Suchen',q:'Was suchst du? Auto, Handy, Haus…',allc:'Alle Städte',all:'Alle Anzeigen',min:'Preis ab',max:'Preis bis',s_new:'Neueste',s_low:'Günstigste',s_high:'Teuerste',
count:n=>n+(n==1?' Anzeige':' Anzeigen'),live:'Live-Anzeigen, für alle Besucher sichtbar',local:'Vorschau: Deine Anzeigen bleiben auf diesem Gerät',loading:'Wird geladen…',none:'Keine Anzeigen',none2:'Versuche ein anderes Wort oder eine andere Stadt, oder gib die erste Anzeige auf.',sample:'Beispiel',cur:'MRU',talk:'Preis auf Anfrage',neg:'Verhandelbar',
detail:'Anzeigendetails',newad:'Neue Anzeige',f_title:'Titel der Anzeige',f_cat:'Kategorie',f_city:'Stadt',f_price:'Preis (MRU)',f_neg:'Verhandelbar',f_desc:'Beschreibung',f_photo:'Foto (optional)',f_name:'Dein Name',f_phone:'Telefon (optional)',publish:'Anzeige veröffentlichen',
e_title:'Schreibe einen Titel mit mindestens 4 Zeichen.',e_phone:'Ungültige Nummer für dieses Land. Schreibe sie wie das Beispiel im Feld.',e_name:'Schreibe deinen Namen.',e_save:'Veröffentlichen fehlgeschlagen, versuche es noch einmal.',ok:'Deine Anzeige ist online',deleted:'Anzeige gelöscht',wa:'WhatsApp',call:'Anrufen',del:'Meine Anzeige löschen',seller:'Verkäufer',
ago:(n,u)=>'vor '+n+' '+({m:'Min.',h:'Std.',d:(n==1?'Tag':'Tagen')})[u],now:'gerade eben',foot:'Kleinanzeigen in Mauretanien',safety:'Tipp: Triff den Verkäufer an einem öffentlichen Ort und prüfe den Artikel vor dem Bezahlen.',favsT:'Meine Favoriten',mineT:'Meine Anzeigen',waMsg:'Hallo, ich habe deine Anzeige auf SoukMR gesehen: ',
code:'Bestätigungscode (SMS)',sendCode:'Code anfordern',verify:'Code bestätigen',codeSent:'Code an dein Handy gesendet',e_code:'Falscher oder abgelaufener Code.',e_sms:'SMS konnte nicht gesendet werden. Prüfe die Nummer und versuche es noch einmal.',phoneReq:'Für ein Konto wird eine Telefonnummer benötigt.',signOut:'Abmelden',signedOut:'Du bist abgemeldet. Um zurückzukommen, tippe auf „Anmelden“.',phoneLocked:'Deine bestätigte Nummer',reportDup:'Du hast diese Anzeige schon gemeldet',e_load:'Anzeigen konnten nicht geladen werden. Prüfe deine Verbindung.'},

es: {pw:'Contraseña',pwNew:'Elige una contraseña (al menos 6 letras o números)',pwChange:'Nueva contraseña (opcional)',e_pw:'La contraseña necesita al menos 6 letras o números.',e_login:'Número o contraseña incorrectos.',e_pwSet:'No se pudo guardar la contraseña, inténtalo de nuevo.',forgot:'¿Olvidaste tu contraseña?',toUp:'¿Aún no tienes cuenta? Crea una',toIn:'¿Ya tienes cuenta? Entra',upT:'Crear una cuenta',resetT:'Nueva contraseña',inNote:'Entra con tu número de teléfono y tu contraseña. ¿Creaste tu cuenta antes de que hubiera contraseñas? Toca «¿Olvidaste tu contraseña?» para elegir una.',upNote:'Te enviamos un código una sola vez para confirmar tu número.',resetNote:'Te enviamos un código para comprobar que es tu número y luego se guarda tu nueva contraseña.',pwSaved:'Contraseña guardada',pwShow:'Mostrar contraseña',pwHide:'Ocultar contraseña',phoneNum:'Número de teléfono',login:'Entrar',loginNote:'Escribe tu número de teléfono y te enviaremos un código por SMS. Si ya tienes una cuenta con este número, volverás a entrar en ella.',welcomeBack:'¡Bienvenido de nuevo!',
phT:'¿Quién puede ver mi número?',phShow:'Mostrar mi número (llamadas y WhatsApp)',phHide:'Ocultar mi número, solo mensajes',phNote:'Se aplica a todos tus anuncios. También puedes cambiarlo en cada anuncio.',
verified:'Número verificado',verifiedT:'Número confirmado con un código SMS',showNum:'Ver número',safetyT:'Compra y vende con seguridad',tip1:'Queda con el vendedor en un lugar público y de día.',tip2:'Revisa bien el artículo antes de pagar.',tip3:'Nunca pagues por adelantado y nunca compartas tu código SMS.',e_limit:'Límite alcanzado, inténtalo más tarde.',privacyL:'Política de privacidad',
theme:'Apariencia',dark:'Oscuro',light:'Claro (día)',toDark:'Modo oscuro',toLight:'Modo día',edit:'Editar',editT:'Editar anuncio',saveEd:'Guardar cambios',updated:'Tu anuncio se ha actualizado',
report:'Denunciar este anuncio',repT:'Denunciar un anuncio',r_scam:'Estafa o fraude',r_sold:'Ya vendido o no disponible',r_cat:'Categoría o precio incorrectos',r_bad:'Contenido ofensivo o prohibido',r_other:'Otro motivo',r_note:'Detalles (opcional)',r_send:'Enviar denuncia',r_pick:'Elige un motivo.',reported:'Gracias, denuncia enviada. El anuncio ya no se te muestra.',
f_photos:'Fotos (hasta 5, la primera es la portada)',maxPh:'Máximo 5 fotos',cover:'Portada',anyx:'Todos',e_year:'Año no válido.',privNote:'Nunca compartas contraseñas ni datos bancarios en los mensajes.',you:'Tú',msgs:'Mensajes',msg:'Escribir al vendedor',noChats:'Aún no hay conversaciones. Abre un anuncio y toca «Escribir al vendedor».',typeMsg:'Escribe un mensaje…',send:'Enviar',
showPh:'Mostrar mi número en el anuncio',onlyChat:'Este vendedor prefiere que le escriban por mensaje.',chatOff:'Los mensajes solo funcionan en la versión en línea.',demoChat:'Anuncio de ejemplo: nadie responderá.',e_send:'No se pudo enviar, inténtalo de nuevo.',about:'Anuncio: ',copied:'Número copiado',
w_t:'Bienvenido a SoukMR',w_s:'Compra y vende en tu barrio: Nouakchott, Nouadhibou, Zouérate y toda Mauritania.',w_create:'Entrar o crear una cuenta',w_browse:'Ver primero',signup:'Entrar o crear una cuenta',signupBtn:'Crear mi cuenta',created:'Cuenta creada, ¡bienvenido!',delAcc:'Eliminar mi cuenta',accDel:'Cuenta eliminada',
home:'Inicio',sell:'Vender',acc:'Cuenta',sector:'Barrio',alls:'Todos los barrios',f_sector:'Barrio',acc_t:'Mi cuenta',acc_note:'Guarda tus datos una vez y se rellenarán en cada anuncio.',saveProf:'Guardar',profSaved:'Cuenta guardada',lang:'Idioma',
myCount:n=>n+(n==1?' anuncio publicado':' anuncios publicados'),sellerAds:'Todos sus anuncios',sellerT:n=>'Anuncios de '+n,needAcc:'Primero crea tu cuenta',mine:'Mis anuncios',favs:'Favoritos',post:'Publicar anuncio',find:'Buscar',q:'¿Qué buscas? coche, teléfono, casa…',allc:'Todas las ciudades',all:'Todos los anuncios',min:'Precio mín.',max:'Precio máx.',s_new:'Más recientes',s_low:'Más baratos',s_high:'Más caros',
count:n=>n+(n==1?' anuncio':' anuncios'),live:'Anuncios en directo, visibles para todos',local:'Modo vista previa: tus anuncios se quedan en este dispositivo',loading:'Cargando…',none:'No hay anuncios',none2:'Prueba otra palabra u otra ciudad, o publica el primer anuncio.',sample:'ejemplo',cur:'MRU',talk:'Precio a consultar',neg:'Negociable',
detail:'Detalles del anuncio',newad:'Nuevo anuncio',f_title:'Título del anuncio',f_cat:'Categoría',f_city:'Ciudad',f_price:'Precio (MRU)',f_neg:'Negociable',f_desc:'Descripción',f_photo:'Foto (opcional)',f_name:'Tu nombre',f_phone:'Teléfono (opcional)',publish:'Publicar anuncio',
e_title:'Escribe un título de al menos 4 caracteres.',e_phone:'Número no válido para este país. Escríbelo como el ejemplo de la casilla.',e_name:'Escribe tu nombre.',e_save:'No se pudo publicar, inténtalo de nuevo.',ok:'Tu anuncio está publicado',deleted:'Anuncio eliminado',wa:'WhatsApp',call:'Llamar',del:'Eliminar mi anuncio',seller:'Vendedor',
ago:(n,u)=>'hace '+n+' '+({m:'min',h:'h',d:(n==1?'día':'días')})[u],now:'ahora mismo',foot:'Anuncios clasificados en Mauritania',safety:'Consejo: queda con el vendedor en un lugar público y revisa el artículo antes de pagar.',favsT:'Mis favoritos',mineT:'Mis anuncios',waMsg:'Hola, he visto tu anuncio en SoukMR: ',
code:'Código de verificación (SMS)',sendCode:'Recibir el código',verify:'Confirmar el código',codeSent:'Código enviado a tu teléfono',e_code:'Código incorrecto o caducado.',e_sms:'No se pudo enviar el SMS. Revisa el número e inténtalo de nuevo.',phoneReq:'Se necesita un número de teléfono para crear una cuenta.',signOut:'Cerrar sesión',signedOut:'Has cerrado sesión. Para volver, toca «Entrar».',phoneLocked:'Tu número verificado',reportDup:'Ya denunciaste este anuncio',e_load:'No se pudieron cargar los anuncios. Revisa tu conexión.'},

// Pulaar: first version, to be checked by a native speaker. Missing keys show in French.
ff: {phoneNum:'Limoore telefon',login:'Naatu',welcomeBack:'Jaɓɓaama kadi!',
verified:'Limoore teskaaɗo',showNum:'Hollu limoore',safetyT:'Soodde e yeeyde e kisal',
theme:'Mbaydi',dark:'Niɓɓeewi',light:'Ndaygu (ñalawma)',toDark:'Niɓɓeewi',toLight:'Ñalawma',edit:'Waylu',editT:'Waylu anons',saveEd:'Danndu bayle',
report:'Habru anons ndee',r_other:'Sabaabu goɗɗo',r_send:'Neldu',
cover:'Natal gadanal',anyx:'Fof',you:'Aan',msgs:'Bataakeeji',msg:'Winndan yeeyoowo',typeMsg:'Winndu bataake…',send:'Neldu',copied:'Limoore nde natti',
w_t:'Jaɓɓaama e SoukMR',w_s:'Soodu, yeeyu e kartiye maa: Nouakchott, Nouadhibou, Zouérate e Muritani fof.',w_create:'Naatu walla sos konte',w_browse:'Yiy tawo',signup:'Naatu walla sos konte',signupBtn:'Sos konte am',created:'Konte maa sosaama, jaɓɓaama!',delAcc:'Momtu konte am',accDel:'Konte momtaama',
home:'Galle',sell:'Yeeyde',acc:'Konte',sector:'Kartiye',alls:'Kartiyeeji fof',f_sector:'Kartiye',acc_t:'Konte am',saveProf:'Danndu',profSaved:'Konte danndaama',lang:'Ɗemngal',
sellerAds:'Anonsuuji makko fof',sellerT:n=>'Anonsuuji '+n,needAcc:'Sos konte maa tawo',mine:'Anonsuuji am',favs:'Ko mi yiɗi',post:'Bayyin anons',find:'Yiylo',q:'Hol ko yiylataa? oto, telefon, suudu…',allc:'Gure fof',all:'Anonsuuji fof',min:'Coggu gila',max:'Haa',s_new:'Ɓuri hesɗude',s_low:'Ɓuri hoyde',s_high:'Ɓuri tiiɗude',
count:n=>n+' anons',loading:'Nana loowa…',none:'Alaa anons',sample:'misal',cur:'MRU',talk:'Coggu ina haalee',neg:'Ina haalee',
detail:'Anons',newad:'Anons kesum',f_title:'Tiitoonde anons',f_cat:'Fedde',f_city:'Wuro',f_price:'Coggu (MRU)',f_neg:'Ina haalee',f_desc:'Cifol',f_name:'Innde maa',f_phone:'Telefon (wonaa doolol)',publish:'Bayyin anons',
e_name:'Winndu innde maa.',ok:'Anons maa bayyinaama',deleted:'Anons momtaama',wa:'WhatsApp',call:'Noddu',del:'Momtu anons am',seller:'Yeeyoowo',
now:'Jooni',foot:'Anonsuuji Muritani',favsT:'Ko mi yiɗi',mineT:'Anonsuuji am',waMsg:'A jaraama, mi yi\'ii anons maa e SoukMR: ',
code:'Kod (SMS)',sendCode:'Heɓ kod',verify:'Teeŋtin kod',codeSent:'Kod neldaama e telefon maa',e_code:'Kod oo moƴƴaani.',signOut:'Yaltu',signedOut:'A yaltii. Ngam rutteede, ñoƴƴu « Naatu ».'},

// Wolof: first version, to be checked by a native speaker. Missing keys show in French.
wo: {phoneNum:'Nimero telefon',login:'Duggu',welcomeBack:'Dalal ak jàmm ci kanam!',
verified:'Nimero bu ñu wóor',showNum:'Wone nimero bi',safetyT:'Jënd ak jaay ci kaarange',
theme:'Melo',dark:'Lëndëm',light:'Leer (bëccëg)',toDark:'Lëndëm',toLight:'Bëccëg',edit:'Soppi',editT:'Soppi yéenekaay bi',saveEd:'Denc coppite yi',
report:'Yëgle yéenekaay bii',r_other:'Beneen lu tax',r_send:'Yónne',
cover:'Nataal bu jëkk',anyx:'Yépp',you:'Yaw',msgs:'Bataaxal yi',msg:'Bindal jaaykat bi',typeMsg:'Bindal bataaxal…',send:'Yónne',copied:'Nimero bi koppi nañu ko',
w_t:'Dalal ak jàmm ci SoukMR',w_s:'Jënd ak jaay ci sa gox: Nouakchott, Nouadhibou, Zouérate ak Gànnaar gépp.',w_create:'Duggu walla sos kont',w_browse:'Seetal ba jëkk',signup:'Duggu walla sos kont',signupBtn:'Sos sama kont',created:'Sa kont sosu na, dalal ak jàmm!',delAcc:'Far sama kont',accDel:'Kont bi far nañu ko',
home:'Kër',sell:'Jaay',acc:'Kont',sector:'Gox',alls:'Gox yépp',f_sector:'Gox',acc_t:'Sama kont',saveProf:'Denc',profSaved:'Kont bi denc nañu ko',lang:'Làkk',
sellerAds:'Yéenekaay yam yépp',sellerT:n=>'Yéenekaay yu '+n,needAcc:'Sosal sa kont ba jëkk',mine:'Samay yéenekaay',favs:'Li ma bëgg',post:'Def ab yéenekaay',find:'Seet',q:'Lan ngay seet? oto, telefon, kër…',allc:'Dëkk yépp',all:'Yéenekaay yépp',min:'Njëg dale ci',max:'Ba ci',s_new:'Yu gëna bees',s_low:'Yu gëna yomb',s_high:'Yu gëna jafe',
count:n=>n+' yéenekaay',loading:'Mi ngi yeb…',none:'Amul benn yéenekaay',sample:'misaal',cur:'MRU',talk:'Njëg ji, ñu waxaale',neg:'Mën nañu waxaale',
detail:'Yéenekaay',newad:'Yéenekaay bu bees',f_title:'Turu yéenekaay bi',f_cat:'Xeet',f_city:'Dëkk',f_price:'Njëg (MRU)',f_neg:'Mën nañu waxaale',f_desc:'Melokaanu li ngay jaay',f_name:'Sa tur',f_phone:'Telefon (du lu war)',publish:'Def yéenekaay bi',
e_name:'Bindal sa tur.',ok:'Sa yéenekaay génn na',deleted:'Yéenekaay bi far nañu ko',wa:'WhatsApp',call:'Woo',del:'Far sama yéenekaay',seller:'Jaaykat',
now:'Léegi',foot:'Yéenekaay yu Gànnaar',favsT:'Li ma bëgg',mineT:'Samay yéenekaay',waMsg:'Salaam aleekum, gis naa sa yéenekaay ci SoukMR: ',
code:'Kod (SMS)',sendCode:'Jot kod bi',verify:'Dëggal kod bi',codeSent:'Yónne nañu kod bi ci sa telefon',e_code:'Kod bi baaxul.',signOut:'Génn',signedOut:'Génn nga. Ngir dellu, bësal « Duggu ».'}
};
