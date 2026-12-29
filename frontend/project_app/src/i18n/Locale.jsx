import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { localeNames, translate, formatNumber, formatDate } from "./messages";
import s from "./Locale.module.css";

const LocaleContext = createContext(null);
const storageKey = "1337-next.language";
function readLocale() {
  try {
    const saved = localStorage.getItem(storageKey);
    return Object.hasOwn(localeNames, saved) ? saved : "en";
  } catch {
    return "en";
  }
}
export function LocaleProvider({ children }) {
  const [locale, setLocale] = useState(readLocale);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    try {
      localStorage.setItem(storageKey, locale);
    } catch {
      /* Preferences are optional when storage is blocked. */
    }
  }, [locale]);
  const value = useMemo(
    () => ({
      locale,
      setLocale: (value) => {
        if (Object.hasOwn(localeNames, value)) setLocale(value);
      },
      t: (key, params) => translate(locale, key, params),
      number: (value) => formatNumber(locale, value),
      date: (value) => formatDate(locale, value),
    }),
    [locale],
  );
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}
export function useLocale() {
  return useContext(LocaleContext);
}
export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLocale();
  const id = useId();
  return (
    <div className={s.switcher}>
      <label htmlFor={id}>{t("Language")}</label>
      <select
        id={id}
        value={locale}
        onChange={(event) => setLocale(event.target.value)}
      >
        {Object.entries(localeNames).map(([value, label]) => (
          <option value={value} key={value} lang={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

// Keep native constraints and focus behavior, but localize their validation messages.
export function LocalizedForm({ children, onSubmit, ...props }) {
  const { locale, t } = useLocale();
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (!form) return;
    for (const field of form.elements) {
      if (field.dataset?.validationKey)
        field.setCustomValidity(t(field.dataset.validationKey));
    }
  }, [locale, t, form]);
  function invalid(event) {
    const field = event.target;
    let key = field.dataset.validationKey;
    if (!key) {
      key = field.validity.valueMissing
        ? "This field is required."
        : field.validity.typeMismatch
          ? "Enter a valid email address."
          : field.validity.rangeUnderflow && field.dataset.rangeUnderflowKey
            ? field.dataset.rangeUnderflowKey
          : field.validity.tooLong
            ? "This value is too long."
            : "Use the requested format.";
    }
    field.dataset.validationKey = key;
    field.setCustomValidity(t(key));
  }
  function submit(event) {
    for (const field of event.currentTarget.elements) {
      if (
        field.required &&
        typeof field.value === "string" &&
        !field.value.trim()
      ) {
        event.preventDefault();
        field.dataset.validationKey = "Please enter text, not just spaces.";
        field.setCustomValidity(t(field.dataset.validationKey));
        field.reportValidity();
        return;
      }
    }
    onSubmit?.(event);
  }
  return (
    <form
      {...props}
      ref={setForm}
      onSubmit={submit}
      onInvalid={invalid}
      onInput={(event) => {
        const field = event.target;
        if (field.setCustomValidity) {
          field.setCustomValidity("");
          delete field.dataset.validationKey;
        }
      }}
    >
      {children}
    </form>
  );
}
