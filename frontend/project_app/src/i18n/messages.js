import { frameMessages } from "./frameMessages.js";
import { recruiterUpdatesMessages } from "./recruiterUpdatesMessages.js";
import { profileEditingMessages } from "./profileEditingMessages.js";
import { studentMessages } from "./studentMessages.js";
import { approvalMessages } from "./approvalMessages.js";
import { updatesMessages } from "./updatesMessages.js";
import { profileMessages } from "./profileMessages.js";
import { recruiterMessages } from "./recruiterMessages.js";
import { chatbotMessages } from "./chatbotMessages.js";
import { designMessages } from "./designMessages.js";
import { reviewMessages } from "./reviewMessages.js";
import { recommendationMessages } from "./recommendationMessages.js";
import { legalMessages } from "./legalMessages.js";
// English phrases are stable message IDs. User-authored content is never translated.
export const messages = {
  en: {},
  fr: {},
  ar: {},
};
const rows = [
  ["Forgot your password?","Mot de passe oublié ?","هل نسيت كلمة المرور؟"],
  ["Enter your email and we will send you a link to reset your password","Saisissez votre adresse e-mail pour recevoir un lien de réinitialisation.","أدخل بريدك الإلكتروني لنرسل لك رابط إعادة تعيين كلمة المرور"],
  ["Send reset link","Envoyer le lien de réinitialisation","إرسال رابط إعادة التعيين"],
  ["Back to login","Retour à la connexion","العودة إلى تسجيل الدخول"],
  ["Contact us","Nous contacter","تواصل معنا"],
  ["WhatsApp","WhatsApp","واتساب"],
  ["Gmail","Gmail","Gmail"],
  ["Loading contact details.","Chargement des coordonnées.","جارٍ تحميل معلومات التواصل."],
  ["Could not load contact details.","Impossible de charger les coordonnées.","تعذّر تحميل معلومات التواصل."],
  ["Your request is under process.","Votre demande est en cours de traitement.","طلبك قيد المعالجة."],
  ["Resend verification email to {email}?","Renvoyer l’e-mail de vérification à {email} ?","إعادة إرسال رسالة التحقق إلى {email}؟"],
  ["Reviews","Avis","المراجعات"],
  ["Community reviews","Avis de la communauté","مراجعات المجتمع"],
  ["Read and share honest reviews with your community.","Lisez et partagez des avis sincères avec votre communauté.","اقرأ وشارك مراجعات صادقة مع مجتمعك."],
  ["Read community reviews","Lire les avis de la communauté","اقرأ مراجعات المجتمع"],
  ["Discover community reviews and opportunities for your next step.","Découvrez les avis de la communauté et des opportunités pour votre prochaine étape.","اكتشف مراجعات المجتمع وفرص خطوتك القادمة."],
  ["Write a review","Rédiger un avis","اكتب مراجعة"],
  ["Your review","Votre avis","مراجعتك"],
  ["Publish review","Publier un avis","نشر المراجعة"],
  ["Publishing review.","Publication de votre avis.","جارٍ نشر المراجعة."],
  ["Review published successfully.","Avis publié avec succès.","تم نشر المراجعة بنجاح."],
  ["Could not publish your review. Please try again.","Impossible de publier votre avis. Réessayez.","تعذر نشر مراجعتك. حاول مرة أخرى."],
  ["Reviews are available to student accounts.","Les avis sont accessibles aux comptes étudiants.","المراجعات متاحة لحسابات الطلاب."],
  ["Could not load reviews. Please try again.","Impossible de charger les avis. Réessayez.","تعذر تحميل المراجعات. حاول مرة أخرى."],
  ["Loading reviews.","Chargement des avis.","جارٍ تحميل المراجعات."],
  ["No reviews yet","Aucun avis pour le moment","لا توجد مراجعات بعد"],
  ["Be the first to write a review.","Soyez le premier à rédiger un avis.","كن أول من يكتب مراجعة."],
  ["Keep reviews constructive and respect other people's privacy.","Publiez des avis constructifs et respectez la vie privée des autres.","اجعل مراجعاتك بناءة واحترم خصوصية الآخرين."],
  ["Guest","Visiteur","زائر"],
...designMessages,
["Refresh offers","Actualiser les offres","تحديث العروض"],
["Loading offers.","Chargement des offres.","جار تحميل العروض."],
["Could not load offers. Please try again.","Impossible de charger les offres. Réessayez.","تعذر تحميل العروض. حاول مرة أخرى."],
["Database offers: {count}","Offres en base : {count}","العروض في قاعدة البيانات: {count}"],
["Database offer","Offre en base","عرض من قاعدة البيانات"],
["No offers in this database yet","Aucune offre dans cette base pour le moment","لا توجد عروض في قاعدة البيانات بعد"],
["Offers added to the connected database will appear here.","Les offres ajoutées à la base connectée apparaîtront ici.","ستظهر هنا العروض المضافة إلى قاعدة البيانات المتصلة."],
["No requirements provided.","Aucun prérequis indiqué.","لم يتم تحديد متطلبات."],
["Applications are not available yet.","Les candidatures ne sont pas encore disponibles.","التقديم غير متاح بعد."],
["Experiences are saved to your account. Offers come from the database. Applications are previews.","Les expériences sont enregistrées dans votre compte. Les offres viennent de la base. Les candidatures sont des aperçus.","تُحفظ التجارب في حسابك. العروض من قاعدة البيانات. الطلبات للمعاينة."],
["Offers come from the database. Guest experiences and applications use temporary sample data.","Les offres viennent de la base. Les expériences des visiteurs et les candidatures utilisent des exemples temporaires.","العروض من قاعدة البيانات. تجارب الزوار والطلبات تستخدم بيانات تجريبية مؤقتة."],
["Browse database offers and explore sample experiences.","Consultez les offres de la base et explorez des exemples de récits.","تصفح عروض قاعدة البيانات واستكشف تجارب نموذجية."],
  ["Continue securely with your 42 account.","Continuez avec votre compte 42 en toute sécurité.","تابع بأمان باستخدام حسابك في 42."],
  ["42 sign-in is not configured yet. Use your username and password.","La connexion 42 n’est pas encore configurée. Utilisez votre identifiant et votre mot de passe.","تسجيل الدخول عبر 42 غير مُعدّ بعد. استخدم اسم المستخدم وكلمة المرور."],
  ["42 sign-in was cancelled. You can try again.","La connexion 42 a été annulée. Vous pouvez réessayer.","تم إلغاء تسجيل الدخول عبر 42. يمكنك المحاولة مجددًا."],
  ["Your 42 sign-in request expired. Please try again.","Votre demande de connexion 42 a expiré. Veuillez réessayer.","انتهت صلاحية طلب تسجيل الدخول عبر 42. يرجى المحاولة مجددًا."],
  ["An account already uses this username or email. Sign in with your password or contact an administrator.","Un compte utilise déjà cet identifiant ou cet e-mail. Connectez-vous avec votre mot de passe ou contactez un administrateur.","يوجد حساب يستخدم اسم المستخدم أو البريد الإلكتروني هذا. سجّل الدخول بكلمة المرور أو تواصل مع المسؤول."],
  ["This account is inactive. Contact an administrator.","Ce compte est désactivé. Contactez un administrateur.","هذا الحساب غير نشط. تواصل مع المسؤول."],
  ["42 sign-in failed. Please try again.","La connexion 42 a échoué. Veuillez réessayer.","تعذر تسجيل الدخول عبر 42. يرجى المحاولة مجددًا."],
["Open student workspace","Ouvrir l’espace étudiant","فتح مساحة الطالب"],
["Experiences are saved to your account. Offers and applications are previews.","Les expériences sont enregistrées dans votre compte. Les offres et candidatures sont des aperçus.","تُحفظ التجارب في حسابك. العروض والطلبات للمعاينة."],
["Could not load experiences. Please try again.","Impossible de charger les expériences. Réessayez.","تعذر تحميل التجارب. يرجى المحاولة مجددًا."],
["Loading experiences.","Chargement des expériences.","جارٍ تحميل التجارب."],
["Experience shared successfully.","Expérience partagée avec succès.","تمت مشاركة التجربة بنجاح."],
["Preview story added. Changes are temporary.","Récit ajouté à l’aperçu. Les modifications sont temporaires.","أُضيفت التجربة للمعاينة. التغييرات مؤقتة."],
["Comments and helpful reactions are coming soon.","Les commentaires et réactions seront bientôt disponibles.","التعليقات والتفاعلات ستكون متاحة قريبًا."],
["Sharing experience.","Partage en cours.","جارٍ مشاركة التجربة."],
  ["Sign in with 42","Se connecter avec 42","تسجيل الدخول باستخدام 42"],
  ["42 sign-in is coming soon. Use your username and password for now.","La connexion avec 42 sera bientôt disponible. Utilisez votre nom d’utilisateur et votre mot de passe pour le moment.","تسجيل الدخول باستخدام 42 متاح قريبًا. استخدم اسم المستخدم وكلمة المرور حاليًا."],
  ["or","ou","أو"],
  ["Home navigation","Navigation principale","التنقل الرئيسي"],
  ["Discover","Découvrir","اكتشف"],
  ["How it works","Comment ça marche","كيف تعمل المنصة"],
  ["Your account","Votre compte","حسابك"],
  ["Discover the platform","Découvrir la plateforme","اكتشف المنصة"],
  ["Built for the journey beyond the campus.","Pour votre parcours au-delà du campus.","من أجل رحلتك بعد الحرم الجامعي."],
  ["Your internship journey","Votre parcours de stage","رحلتك نحو التدريب"],
  ["THE NEXT CHAPTER","LE PROCHAIN CHAPITRE","الفصل القادم"],
  ["Learn from experience","Apprendre de l’expérience","تعلّم من التجارب"],
  ["Interviews. Lessons. Honest advice.","Entretiens. Leçons. Conseils sincères.","مقابلات. دروس. نصائح صادقة."],
  ["Find your direction","Trouver votre voie","اعثر على مسارك"],
  ["Explore internships and opportunities.","Explorez les stages et les opportunités.","استكشف فرص التدريب والعمل."],
  ["Take your next step","Franchir la prochaine étape","خذ خطوتك التالية"],
  ["Build your profile. Share your story.","Créez votre profil. Partagez votre histoire.","أنشئ ملفك الشخصي. شارك قصتك."],
  ["LEARN · CONNECT · GROW","APPRENDRE · ÉCHANGER · GRANDIR","تعلّم · تواصل · تطوّر"],
  ["YOUR COMMUNITY, YOUR NEXT STEP","VOTRE COMMUNAUTÉ, VOTRE PROCHAINE ÉTAPE","مجتمعك، خطوتك التالية"],
  ["Good things start with shared experience.","Les belles choses commencent par le partage.","البدايات الجميلة تنطلق من مشاركة التجارب."],
  ["Get a feel for the community in our student workspace preview.","Découvrez la communauté dans l’aperçu de notre espace étudiant.","تعرّف على المجتمع من خلال معاينة مساحة الطالب."],
  ["Keep your next steps together.","Gardez vos prochaines étapes au même endroit.","اجمع خطواتك القادمة في مكان واحد."],
  ["Explore a simple workspace for following your applications.","Découvrez un espace simple pour suivre vos candidatures.","استكشف مساحة بسيطة لمتابعة طلباتك."],
  ["Explore preview","Explorer l’aperçu","استكشف المعاينة"],
  ["Preview experiences, offers and applications use sample data. Changes are temporary.","Les expériences, offres et candidatures de l’aperçu utilisent des exemples. Les modifications sont temporaires.","تستخدم معاينة التجارب والعروض والطلبات بيانات تجريبية. التغييرات مؤقتة."],
  ["MAKE IT YOURS","À VOUS DE JOUER","ابدأ رحلتك"],
  ["Start with your story.","Commencez par votre histoire.","ابدأ بقصتك."],
  ["Create your student account, introduce yourself, and save your CV to your profile.","Créez votre compte étudiant, présentez-vous et ajoutez votre CV à votre profil.","أنشئ حساب الطالب، وعرّف بنفسك، واحفظ سيرتك الذاتية في ملفك الشخصي."],
  ["Your place in the 1337 community.","Votre place dans la communauté 1337.","مكانك في مجتمع 1337."],
  ["Add your details and upload your CV.","Ajoutez vos informations et votre CV.","أضف معلوماتك وارفع سيرتك الذاتية."],
  ["Explore the community","Explorez la communauté","استكشف المجتمع"],
  ["Discover the student workspace preview.","Découvrez l’aperçu de l’espace étudiant.","اكتشف معاينة مساحة الطالب."],
  ["A FUTURE WORTH SHARING","UN AVENIR À PARTAGER","مستقبل يستحق المشاركة"],
  ["Your experience could be someone else's first step.","Votre expérience peut être le premier pas de quelqu’un d’autre.","قد تكون تجربتك الخطوة الأولى لشخص آخر."],
  ["Back to top","Retour en haut","العودة إلى الأعلى"],
  ["Your profile", "Votre profil", "ملفك الشخصي"],
  ["Loading profile.", "Chargement du profil.", "جار تحميل الملف الشخصي."],
  ["Could not load your profile. Please try again.", "Impossible de charger votre profil. Réessayez.", "تعذر تحميل ملفك الشخصي. حاول مجددا."],
  ["Try again", "Réessayer", "حاول مجددا"],
  ["Company name", "Nom de l’entreprise", "اسم الشركة"],
  ["About you", "À propos de vous", "نبذة عنك"],
  ["Company description", "Présentation de l’entreprise", "وصف الشركة"],
  ["Upload CV", "Importer un CV", "رفع السيرة الذاتية"],
  ["A CV is saved to your profile.", "Un CV est enregistré dans votre profil.", "تم حفظ سيرة ذاتية في ملفك الشخصي."],
  ["No CV uploaded yet.", "Aucun CV importé pour le moment.", "لم ترفع سيرة ذاتية بعد."],
  ["Save profile", "Enregistrer le profil", "حفظ الملف الشخصي"],
  ["Profile saved.", "Profil enregistré.", "تم حفظ الملف الشخصي."],
  ["Please sign in again.", "Veuillez vous reconnecter.", "يرجى تسجيل الدخول مجددا."],
  ["No editable profile is available for this role.", "Aucun profil modifiable pour ce rôle.", "لا يوجد ملف قابل للتعديل لهذا الدور."],
  ["Language", "Langue", "اللغة"],
  ["Skip to content", "Aller au contenu", "الانتقال إلى المحتوى"],
  ["1337 Next home", "Accueil 1337 Next", "الصفحة الرئيسية لـ 1337 Next"],
  [
    "Built around your next chapter",
    "Pour votre prochaine étape",
    "معك في خطوتك القادمة",
  ],
  ["Signing out…", "Déconnexion…", "جارٍ تسجيل الخروج…"],
  ["Sign out", "Se déconnecter", "تسجيل الخروج"],
  ["Join the community", "Rejoindre la communauté", "انضم إلى المجتمع"],
  ["Back to sign in", "Retour à la connexion", "العودة إلى تسجيل الدخول"],
  [
    "THE 1337 INTERNSHIP COMMUNITY",
    "LA COMMUNAUTÉ DES STAGES 1337",
    "مجتمع التدريب المهني في 1337",
  ],
  ["Your next chapter", "Votre prochaine étape", "خطوتك القادمة"],
  ["starts", "commence", "نبدأها"],
  ["together.", "ensemble.", "معًا."],
  [
    "From your first interview to your first day.",
    "Du premier entretien au premier jour.",
    "من أول مقابلة إلى أول يوم عمل.",
  ],
  [
    "A space to learn, share, and find your way forward.",
    "Un espace pour apprendre, partager et avancer.",
    "مساحة للتعلّم والمشاركة وإيجاد طريقك.",
  ],
  ["LEARN", "APPRENDRE", "تعلّم"],
  ["CONNECT", "ÉCHANGER", "تواصل"],
  ["GROW", "PROGRESSER", "تطوّر"],
  [
    "Learn from those who went first.",
    "Apprenez de ceux qui vous ont précédé.",
    "تعلّم من تجارب من سبقوك.",
  ],
  [
    "Internship stories, interview insights, and advice from the 1337 community.",
    "Expériences de stage, entretiens et conseils de la communauté 1337.",
    "تجارب تدريب ونصائح للمقابلات من مجتمع 1337.",
  ],
  [
    "Find your next opportunity.",
    "Trouvez votre prochaine opportunité.",
    "اعثر على فرصتك القادمة.",
  ],
  [
    "A place for internships and jobs that move your journey forward.",
    "Des stages et des emplois pour avancer dans votre parcours.",
    "فرص تدريب وعمل تساعدك على التقدّم.",
  ],
  [
    "Make your experience count.",
    "Donnez du sens à votre expérience.",
    "اجعل تجربتك مفيدة للآخرين.",
  ],
  [
    "Share what you learned and help the next student take their first step.",
    "Partagez vos apprentissages et aidez un autre étudiant à se lancer.",
    "شارك ما تعلّمته وساعد طالبًا آخر على اتخاذ خطوته الأولى.",
  ],
  [
    "A community in the making. A future worth sharing.",
    "Une communauté se construit. Un avenir à partager.",
    "مجتمع نبنيه معًا ومستقبل نتشاركه.",
  ],
  ["YOUR ACCOUNT", "VOTRE COMPTE", "حسابك"],
  ["Welcome, {name}.", "Bienvenue, {name}.", "مرحبًا، {name}."],
  [
    "You're part of the next chapter.",
    "Vous faites partie de la prochaine étape.",
    "أنت جزء من الخطوة القادمة.",
  ],
  ["Username", "Nom d’utilisateur", "اسم المستخدم"],
  ["Email", "E-mail", "البريد الإلكتروني"],
  ["Email address", "Adresse e-mail", "عنوان البريد الإلكتروني"],
  ["Password", "Mot de passe", "كلمة المرور"],
  ["Confirm password", "Confirmer le mot de passe", "تأكيد كلمة المرور"],
  ["Show password", "Afficher le mot de passe", "إظهار كلمة المرور"],
  ["Account role", "Rôle du compte", "دور الحساب"],
  ["Not provided", "Non renseigné", "غير محدد"],
  ["Student", "Étudiant", "طالب"],
  ["Admin", "Administrateur", "مسؤول"],
  ["Recruiter", "Recruteur", "مسؤول توظيف"],
  [
    "Your community space is taking shape.",
    "Votre espace communautaire prend forme.",
    "مساحتك المجتمعية قيد الإنشاء.",
  ],
  [
    "Experiences, opportunities, and conversations will appear here as they become available.",
    "Les expériences, opportunités et conversations apparaîtront ici dès leur disponibilité.",
    "ستظهر هنا التجارب والفرص والمحادثات عندما تصبح متاحة.",
  ],
  ["GOOD TO SEE YOU", "HEUREUX DE VOUS REVOIR", "سعداء بعودتك"],
  ["YOUR NEXT STEP", "VOTRE PROCHAINE ÉTAPE", "خطوتك القادمة"],
  ["Welcome back.", "Bon retour.", "مرحبًا بعودتك."],
  ["Find your people.", "Trouvez votre communauté.", "اعثر على مجتمعك."],
  [
    "Sign in to your 1337 community account.",
    "Connectez-vous à votre compte de la communauté 1337.",
    "سجّل الدخول إلى حسابك في مجتمع 1337.",
  ],
  [
    "Create your student account to get started.",
    "Créez votre compte étudiant pour commencer.",
    "أنشئ حسابك الطلابي للبدء.",
  ],
  ["Account options", "Options du compte", "خيارات الحساب"],
  ["Sign in", "Se connecter", "تسجيل الدخول"],
  ["Create account", "Créer un compte", "إنشاء حساب"],
  ["Please wait…", "Veuillez patienter…", "يرجى الانتظار…"],
  [
    "A little shared experience.",
    "Un peu d’expérience partagée.",
    "قليل من التجارب المشتركة.",
  ],
  [
    "A whole lot of possibility.",
    "Un monde de possibilités.",
    "وكثير من الفرص.",
  ],
  [
    "Preview student workspace",
    "Aperçu de l’espace étudiant",
    "معاينة مساحة الطالب",
  ],
  [
    "Explore with sample data. No account or backend connection required.",
    "Explorez des données de démonstration, sans compte ni connexion au serveur.",
    "استكشف بيانات تجريبية دون حساب أو اتصال بالخادم.",
  ],
  [
    "A student community project.",
    "Un projet communautaire étudiant.",
    "مشروع مجتمع طلابي.",
  ],
  [
    "Learn from experience. Move forward together.",
    "Apprendre de l’expérience. Avancer ensemble.",
    "نتعلّم من التجارب ونتقدّم معًا.",
  ],
  [
    "Passwords do not match.",
    "Les mots de passe ne correspondent pas.",
    "كلمتا المرور غير متطابقتين.",
  ],
  [
    "Your account is ready. Sign in with your username and password.",
    "Votre compte est prêt. Connectez-vous avec votre nom d’utilisateur et votre mot de passe.",
    "حسابك جاهز. سجّل الدخول باستخدام اسم المستخدم وكلمة المرور.",
  ],
  ["You have signed out.", "Vous êtes déconnecté.", "تم تسجيل خروجك."],
  [
    "Signed out on this device. The server could not confirm token revocation.",
    "Déconnexion sur cet appareil. Le serveur n’a pas pu confirmer la révocation du jeton.",
    "تم تسجيل الخروج على هذا الجهاز. تعذّر تأكيد إبطال رمز الجلسة على الخادم.",
  ],
  [
    "Something went wrong. Please try again.",
    "Une erreur est survenue. Veuillez réessayer.",
    "حدث خطأ. يرجى المحاولة مجددًا.",
  ],
  [
    "Please check the highlighted fields.",
    "Veuillez vérifier les champs signalés.",
    "يرجى مراجعة الحقول المحددة.",
  ],
  [
    "Use letters, numbers, or @ . + - _",
    "Utilisez des lettres, des chiffres ou @ . + - _",
    "استخدم أحرفًا لاتينية أو أرقامًا أو الرموز @ . + - _",
  ],
  [
    "We couldn't reach the server. Please try again in a moment.",
    "Le serveur est injoignable. Réessayez dans un instant.",
    "تعذّر الاتصال بالخادم. حاول مجددًا بعد قليل.",
  ],
  [
    "The server is temporarily unavailable. Please try again.",
    "Le serveur est temporairement indisponible. Veuillez réessayer.",
    "الخادم غير متاح مؤقتًا. يرجى المحاولة مجددًا.",
  ],
  [
    "The request could not be completed.",
    "La demande n’a pas pu être traitée.",
    "تعذّر إكمال الطلب.",
  ],
  [
    "Please check your details.",
    "Veuillez vérifier vos informations.",
    "يرجى مراجعة معلوماتك.",
  ],
  [
    "Invalid username or password.",
    "Nom d’utilisateur ou mot de passe incorrect.",
    "اسم المستخدم أو كلمة المرور غير صحيحة.",
  ],
  [
    "This username is already taken.",
    "Ce nom d’utilisateur est déjà utilisé.",
    "اسم المستخدم مستخدم بالفعل.",
  ],
  [
    "This email is already in use.",
    "Cette adresse e-mail est déjà utilisée.",
    "البريد الإلكتروني مستخدم بالفعل.",
  ],
  [
    "Enter a valid email address.",
    "Saisissez une adresse e-mail valide.",
    "أدخل عنوان بريد إلكتروني صالحًا.",
  ],
  ["This field is required.", "Ce champ est obligatoire.", "هذا الحقل مطلوب."],
  [
    "Use the requested format.",
    "Respectez le format demandé.",
    "استخدم التنسيق المطلوب.",
  ],
  [
    "This value is too long.",
    "Cette valeur est trop longue.",
    "القيمة أطول من المسموح.",
  ],
  [
    "Please enter text, not just spaces.",
    "Saisissez du texte, pas seulement des espaces.",
    "يرجى إدخال نص وليس مسافات فقط.",
  ],
  [
    "Please choose a stronger password.",
    "Choisissez un mot de passe plus robuste.",
    "يرجى اختيار كلمة مرور أقوى.",
  ],
  ["The community notebook", "Le carnet de la communauté", "دفتر المجتمع"],
  [
    "A little experience. A lot to share.",
    "Un peu d’expérience. Beaucoup à partager.",
    "تجارب صغيرة تستحق المشاركة.",
  ],
  [
    "Find your next chapter",
    "Trouvez votre prochaine étape",
    "اعثر على خطوتك القادمة",
  ],
  [
    "Explore opportunities to put your skills into practice.",
    "Découvrez des opportunités pour mettre vos compétences en pratique.",
    "اكتشف فرصًا لتطبيق مهاراتك.",
  ],
  [
    "Your next steps, in one place",
    "Vos prochaines étapes, au même endroit",
    "خطواتك القادمة في مكان واحد",
  ],
  [
    "Keep track of the opportunities you have applied to.",
    "Suivez les opportunités auxquelles vous avez postulé.",
    "تابع الفرص التي تقدّمت إليها.",
  ],
  ["Experiences", "Expériences", "التجارب"],
  ["Offers", "Offres", "الفرص"],
  ["Applications", "Candidatures", "الطلبات"],
  ["YOUR COMMUNITY", "VOTRE COMMUNAUTÉ", "مجتمعك"],
  ["Student navigation", "Navigation étudiant", "قائمة تنقل الطالب"],
  ["Better, together.", "Mieux, ensemble.", "معًا أفضل."],
  [
    "Your experience could be someone else's starting point.",
    "Votre expérience peut être le point de départ de quelqu’un d’autre.",
    "قد تكون تجربتك نقطة انطلاق لشخص آخر.",
  ],
  ["Preview student", "Étudiant de démonstration", "طالب تجريبي"],
  ["Student workspace", "Espace étudiant", "مساحة الطالب"],
  ["Back to account", "Retour au compte", "العودة إلى الحساب"],
  ["INTERFACE PREVIEW", "APERÇU DE L’INTERFACE", "معاينة الواجهة"],
  [
    "Fictional sample data. Changes reset when you leave or refresh.",
    "Données fictives. Les modifications disparaissent en quittant ou en actualisant.",
    "بيانات خيالية. تُحذف التغييرات عند المغادرة أو تحديث الصفحة.",
  ],
  ["Community", "Communauté", "المجتمع"],
  [
    "Made for the 1337 journey",
    "Pour le parcours 1337",
    "من أجل رحلتك في 1337",
  ],
  [
    "LEARN. CONNECT. GROW.",
    "APPRENDRE. ÉCHANGER. PROGRESSER.",
    "تعلّم. تواصل. تطوّر.",
  ],
  ["Share an experience", "Partager une expérience", "شارك تجربة"],
  ["Dismiss message", "Fermer le message", "إغلاق الرسالة"],
  [
    "THE FIRST STEP IS EASIER TOGETHER",
    "LE PREMIER PAS EST PLUS FACILE ENSEMBLE",
    "الخطوة الأولى أسهل معًا",
  ],
  ["Someone has been", "D’autres sont passés", "هناك من مرّ"],
  ["where you are", "par là avant", "بما تمرّ به"],
  ["now.", "vous.", "الآن."],
  [
    "Read honest reflections, ask questions, and share what you wish you had known.",
    "Lisez des témoignages sincères, posez vos questions et partagez ce que vous auriez aimé savoir.",
    "اقرأ تجارب صادقة واسأل وشارك ما كنت تتمنى معرفته.",
  ],
  ["START", "DÉBUTER", "ابدأ"],
  ["Shared experiences", "Expériences partagées", "تجارب مشتركة"],
  ["Experience categories", "Catégories des expériences", "فئات التجارب"],
  ["All stories", "Tous les récits", "كل التجارب"],
  ["All", "Tout", "الكل"],
  ["Experience", "Expérience", "تجربة"],
  ["Interview", "Entretien", "مقابلة"],
  ["Advice", "Conseil", "نصيحة"],
  [
    "No stories in this category yet",
    "Aucun récit dans cette catégorie",
    "لا توجد تجارب في هذه الفئة بعد",
  ],
  [
    "Try another category or share the first one.",
    "Essayez une autre catégorie ou partagez le premier récit.",
    "جرّب فئة أخرى أو كن أول من يشارك.",
  ],
  ["Anonymous student", "Étudiant anonyme", "طالب مجهول"],
  [
    "You · preview student",
    "Vous · étudiant de démonstration",
    "أنت · طالب تجريبي",
  ],
  ["Anonymous", "Anonyme", "مجهول"],
  ["Helpful", "Utile", "مفيد"],
  ["Comments ({count})", "Commentaires ({count})", "التعليقات ({count})"],
  ["A GOOD PLACE TO START", "UN BON POINT DE DÉPART", "نقطة انطلاق جيدة"],
  ["Make room for", "Faites place à", "افتح المجال"],
  ["your next chapter.", "votre prochaine étape.", "لخطوتك القادمة."],
  [
    "Explore internships and early-career roles built around what you want to learn.",
    "Découvrez des stages et premiers emplois selon vos envies d’apprentissage.",
    "اكتشف فرص تدريب ووظائف للمبتدئين تناسب ما تريد تعلّمه.",
  ],
  ["Explore opportunities", "Explorer les opportunités", "استكشف الفرص"],
  [
    "A little community care",
    "Prenons soin de la communauté",
    "لنعتنِ بمجتمعنا",
  ],
  [
    "Share what helped you. Respect other people's privacy. Keep feedback thoughtful and constructive.",
    "Partagez ce qui vous a aidé. Respectez la vie privée et formulez des retours constructifs.",
    "شارك ما أفادك واحترم خصوصية الآخرين وقدّم ملاحظات بنّاءة.",
  ],
  [
    "Anonymous stories still deserve a human conversation.",
    "Les récits anonymes méritent aussi un échange humain.",
    "التجارب المجهولة تستحق أيضًا حوارًا إنسانيًا.",
  ],
  ["Search opportunities", "Rechercher des opportunités", "ابحث عن فرص"],
  [
    "Role, company, city, or skill",
    "Poste, entreprise, ville ou compétence",
    "وظيفة أو شركة أو مدينة أو مهارة",
  ],
  ["Opportunity", "Opportunité", "نوع الفرصة"],
  ["Work arrangement", "Mode de travail", "نمط العمل"],
  ["Internship", "Stage", "تدريب"],
  ["Job", "Emploi", "وظيفة"],
  ["Hybrid", "Hybride", "هجين"],
  ["Remote", "À distance", "عن بُعد"],
  ["On-site", "Sur site", "حضوري"],
  [
    "Sample opportunities: {count}",
    "Opportunités de démonstration : {count}",
    "الفرص التجريبية: {count}",
  ],
  ["In your applications", "Dans vos candidatures", "ضمن طلباتك"],
  ["Sample opportunity", "Offre de démonstration", "فرصة تجريبية"],
  ["View details", "Voir les détails", "عرض التفاصيل"],
  [
    "No matching opportunities",
    "Aucune opportunité correspondante",
    "لا توجد فرص مطابقة",
  ],
  [
    "Try another keyword or",
    "Essayez un autre mot-clé ou",
    "جرّب كلمة أخرى أو",
  ],
  ["clear your filters", "réinitialisez les filtres", "امسح عوامل التصفية"],
  ["Pending", "En attente", "قيد الانتظار"],
  ["Accepted", "Acceptée", "مقبول"],
  ["Rejected", "Refusée", "مرفوض"],
  ["Application status", "Statut des candidatures", "حالة الطلبات"],
  [
    "Follow your applications as recruiters review them.",
    "Suivez vos candidatures pendant leur examen par les recruteurs.",
    "تابع طلباتك أثناء مراجعتها من مسؤولي التوظيف.",
  ],
  ["Applied {date}", "Candidature du {date}", "تم التقديم في {date}"],
  ["View offer", "Voir l’offre", "عرض الفرصة"],
  [
    "No applications here yet",
    "Aucune candidature ici pour le moment",
    "لا توجد طلبات هنا بعد",
  ],
  [
    "Browse opportunities and add one to your preview tracker.",
    "Explorez les offres et ajoutez-en une à votre suivi de démonstration.",
    "تصفّح الفرص وأضف إحداها إلى قائمة المتابعة التجريبية.",
  ],
  [
    "A student community in the making.",
    "Une communauté étudiante en construction.",
    "مجتمع طلابي نبنيه معًا.",
  ],
  ["Share your experience", "Partagez votre expérience", "شارك تجربتك"],
  [
    "A preview post stays in this browser session only.",
    "Une publication de démonstration reste uniquement dans cette session.",
    "يبقى المنشور التجريبي في جلسة المتصفح الحالية فقط.",
  ],
  ["Title", "Titre", "العنوان"],
  [
    "What would you tell another student?",
    "Que diriez-vous à un autre étudiant ?",
    "ماذا تود أن تقول لطالب آخر؟",
  ],
  ["Company", "Entreprise", "الشركة"],
  ["(optional)", "(facultatif)", "(اختياري)"],
  ["Category", "Catégorie", "الفئة"],
  ["Your experience", "Votre expérience", "تجربتك"],
  ["Show as anonymous", "Publier anonymement", "النشر بهوية مجهولة"],
  [
    "Add preview experience",
    "Ajouter une expérience de démonstration",
    "إضافة تجربة تجريبية",
  ],
  ["What you'll bring", "Ce que vous apporterez", "المهارات المطلوبة"],
  [
    "This is a fictional opportunity. Adding it to your tracker does not send a CV or application.",
    "Cette offre est fictive. L’ajouter au suivi n’envoie ni CV ni candidature.",
    "هذه فرصة خيالية. إضافتها إلى المتابعة لا ترسل سيرة ذاتية أو طلبًا.",
  ],
  [
    "Already in your applications",
    "Déjà dans vos candidatures",
    "موجود بالفعل ضمن طلباتك",
  ],
  [
    "Add preview application",
    "Ajouter une candidature de démonstration",
    "إضافة طلب تجريبي",
  ],
  ["Community conversation", "Conversation de la communauté", "محادثة المجتمع"],
  [
    "No comments yet. Start the conversation.",
    "Aucun commentaire. Lancez la conversation.",
    "لا توجد تعليقات بعد. ابدأ الحوار.",
  ],
  ["Your comment", "Votre commentaire", "تعليقك"],
  [
    "Add preview comment",
    "Ajouter un commentaire de démonstration",
    "إضافة تعليق تجريبي",
  ],
  ["Close dialog", "Fermer la fenêtre", "إغلاق النافذة"],
  [
    "Your preview experience has been added. It will reset when you leave the preview.",
    "Votre expérience de démonstration a été ajoutée. Elle disparaîtra en quittant l’aperçu.",
    "أُضيفت تجربتك التجريبية. ستُحذف عند مغادرة المعاينة.",
  ],
  [
    'Added "{title}" to your preview applications. Nothing was sent to a company.',
    "« {title} » a été ajouté à vos candidatures de démonstration. Rien n’a été envoyé à une entreprise.",
    "أُضيف «{title}» إلى طلباتك التجريبية. لم يُرسل شيء إلى أي شركة.",
  ],
];
rows.push(...frameMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...studentMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...profileMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...chatbotMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...approvalMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...updatesMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...reviewMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...recruiterMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...[["Recruiter approved, but the notification email could not be sent.","Recruteur approuvé, mais l’e-mail de notification n’a pas pu être envoyé.","تمت الموافقة على مسؤول التوظيف، لكن تعذر إرسال بريد الإشعار."],["Student review","Avis étudiant","تقييم طالب"],["Internship offer","Offre de stage","عرض تدريب"],["Website issue","Problème du site","مشكلة في الموقع"],["Resolved","Résolu","تم الحل"],["Resolve report","Résoudre le signalement","حل البلاغ"],["Dismiss report","Classer le signalement","رفض البلاغ"],["Delete reported content","Supprimer le contenu signalé","حذف المحتوى المبلغ عنه"],["Report updated.","Signalement mis à jour.","تم تحديث البلاغ."],["This permanently deletes the reported content and resolves the report.","Cette action supprime définitivement le contenu signalé et résout le signalement.","سيؤدي هذا إلى حذف المحتوى المبلغ عنه نهائيًا وحل البلاغ."],["Delete this offer and its applications permanently, and resolve this report?","Supprimer définitivement cette offre et les candidatures associées, puis résoudre ce signalement ?","هل تريد حذف هذا العرض وطلبات التقديم المرتبطة به نهائيًا وحل هذا البلاغ؟"],["Mark this report as resolved without deleting its content?","Marquer ce signalement comme résolu sans supprimer son contenu ?","هل تريد حل هذا البلاغ دون حذف محتواه؟"],["Dismiss this report without deleting its content?","Classer ce signalement sans supprimer son contenu ?","هل تريد رفض هذا البلاغ دون حذف محتواه؟"],["Could not update the report. Refresh the list before trying again.","Impossible de modifier le signalement. Actualisez la liste avant de réessayer.","تعذر تحديث البلاغ. حدّث القائمة قبل المحاولة مجددًا."]].filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...[["Search reviews","Rechercher des avis","البحث في التقييمات"],["No matching reviews","Aucun avis correspondant","لا توجد تقييمات مطابقة"],["Clear search","Effacer la recherche","مسح البحث"],["Search applicants","Rechercher des candidats","البحث عن المرشحين"],["Total reports","Total des signalements","إجمالي البلاغات"],["Search reports","Rechercher des signalements","البحث في البلاغات"],["Item type","Type de contenu","نوع المحتوى"],["Sort reports","Trier les signalements","ترتيب البلاغات"],["Newest first","Les plus récents","الأحدث أولاً"],["Oldest first","Les plus anciens","الأقدم أولاً"],["Reporter","Auteur du signalement","مقدم البلاغ"],["Reported user","Utilisateur signalé","المستخدم المبلغ عنه"],["Message","Message","الرسالة"],["Actions","Actions","الإجراءات"],["Content hidden","Contenu masqué","المحتوى مخفي"],["Hide content","Masquer le contenu","إخفاء المحتوى"],["Page {page} of {pages}","Page {page} sur {pages}","الصفحة {page} من {pages}"],["Hide this content from public view and resolve the report? The content will not be deleted.","Masquer ce contenu au public et résoudre le signalement ? Le contenu ne sera pas supprimé.","هل تريد إخفاء هذا المحتوى عن العامة وحل البلاغ؟ لن يتم حذف المحتوى."],["Audit history","Historique des actions","سجل الإجراءات"],["Could not load audit history.","Impossible de charger l’historique.","تعذر تحميل سجل الإجراءات."],["No recorded changes.","Aucune modification enregistrée.","لا توجد تغييرات مسجلة."]].filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...[["Delete report","Supprimer le signalement","حذف البلاغ"],["Reported content","Contenu signalé","المحتوى المبلغ عنه"],["Delete this report? The reported content will not be deleted.","Supprimer ce signalement ? Le contenu signalé ne sera pas supprimé.","هل تريد حذف هذا البلاغ؟ لن يتم حذف المحتوى المبلغ عنه."],["Title","Titre","العنوان"],["Company","Entreprise","الشركة"],["Location","Lieu","الموقع"],["Content","Contenu","المحتوى"]].filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...[["Edit review","Modifier l’avis","تعديل التقييم"],["Delete review","Supprimer l’avis","حذف التقييم"],["Save review","Enregistrer l’avis","حفظ التقييم"],["Delete this review permanently? This cannot be undone.","Supprimer définitivement cet avis ? Cette action est irréversible.","هل تريد حذف هذا التقييم نهائيًا؟ لا يمكن التراجع عن هذا الإجراء."],["Could not save this change. Your review has not been confirmed as updated.","Impossible d’enregistrer cette modification. La mise à jour de votre avis n’a pas été confirmée.","تعذر حفظ هذا التغيير. لم يتم تأكيد تحديث تقييمك."]].filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...recommendationMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...profileEditingMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...recruiterUpdatesMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
rows.push(...legalMessages.filter(([key]) => !rows.some(([existing]) => existing === key)));
for (const [key, enFr, ar] of rows) {
  if (Object.hasOwn(messages.en, key))
    throw new Error(`Duplicate message: ${key}`);
  messages.en[key] = key;
  messages.fr[key] = enFr;
  messages.ar[key] = ar;
}
export const localeNames = { en: "English", fr: "Français", ar: "العربية" };
export function translate(locale, key, params = {}) {
  const text = messages[locale]?.[key] ?? messages.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}
export function formatNumber(locale, value) {
  return new Intl.NumberFormat(locale).format(value);
}
export function formatDate(locale, value) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}
