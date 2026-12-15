'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

export const LOCALES = ['en', 'ru', 'es'] as const
export type Locale = (typeof LOCALES)[number]

export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  ru: 'Русский',
  es: 'Español',
}

const messages = {
  en: {
    appName: 'Timed Petri Nets',
    position: 'Position',
    transition: 'Transition',
    reset: 'Reset',
    saveState: 'Save State',
    restoreState: 'Restore State',
    export: 'Export',
    import: 'Import',
    examples: 'Examples',
    time: 'Time: {time} u.t.',
    settings: 'Settings',
    displaySettings: 'Display Settings',
    showLabels: 'Show Labels',
    showNumbers: 'Show Numbers',
    language: 'Language',
    exampleProducerConsumer: 'Producer–Consumer',
    exampleDiningPhilosophers: 'Dining Philosophers',
    exampleMutualExclusion: 'Mutual Exclusion',
    exampleTrafficLight: 'Traffic Light (timed)',
    exampleAssemblyLine: 'Assembly Line (timed)',
    exampleVendingMachine: 'Vending Machine',
    exportedTitle: 'Model exported',
    exportedDescription: 'Your Petri net model has been exported as JSON.',
    exportFailedTitle: 'Export failed',
    exportFailedDescription: 'There was an error exporting your model.',
    importedTitle: 'Model imported',
    importedDescription: 'Your Petri net model has been successfully imported.',
    importFailedTitle: 'Import failed',
    importFailedDescription: 'The selected file is not a valid Petri net model.',
    initialStateSavedTitle: 'Initial state saved',
    initialStateSavedDescription: 'You can now restore to this state at any time.',
    initialStateRestoredTitle: 'Initial state restored',
    initialStateRestoredDescription: 'The model has been reset to the saved state.',
    canvasResetTitle: 'Canvas reset',
    canvasResetDescription: 'All elements have been removed.',
    exampleLoadedTitle: 'Example loaded',
    exampleLoadedDescription: 'Loaded the {name} example.',
    exampleFailedTitle: 'Example failed to load',
    exampleFailedDescription: 'Could not load the selected example.',
    editPosition: 'Edit Position',
    editTransition: 'Edit Transition',
    editEdge: 'Edit Edge',
    tokens: 'Tokens',
    delay: 'Delay',
    label: 'Label',
    weight: 'Weight',
    labelPlaceholder: 'Enter label',
    labelPosition: 'Label Position',
    selectPosition: 'Select position',
    save: 'Save',
    positionTop: 'Top',
    positionRight: 'Right',
    positionBottom: 'Bottom',
    positionLeft: 'Left',
    errorTitle: 'Something went wrong',
    errorDescription:
      'The simulator hit an unexpected error. You can try again or reload the page.',
    tryAgain: 'Try again',
  },
  ru: {
    appName: 'Временны́е сети Петри',
    position: 'Позиция',
    transition: 'Переход',
    reset: 'Сброс',
    saveState: 'Сохранить состояние',
    restoreState: 'Восстановить состояние',
    export: 'Экспорт',
    import: 'Импорт',
    examples: 'Примеры',
    time: 'Время: {time} у.е.',
    settings: 'Настройки',
    displaySettings: 'Настройки отображения',
    showLabels: 'Показывать подписи',
    showNumbers: 'Показывать номера',
    language: 'Язык',
    exampleProducerConsumer: 'Производитель–потребитель',
    exampleDiningPhilosophers: 'Обедающие философы',
    exampleMutualExclusion: 'Взаимное исключение',
    exampleTrafficLight: 'Светофор (с задержками)',
    exampleAssemblyLine: 'Сборочная линия (с задержками)',
    exampleVendingMachine: 'Торговый автомат',
    exportedTitle: 'Модель экспортирована',
    exportedDescription: 'Модель сети Петри сохранена в файл JSON.',
    exportFailedTitle: 'Ошибка экспорта',
    exportFailedDescription: 'Не удалось экспортировать модель.',
    importedTitle: 'Модель импортирована',
    importedDescription: 'Модель сети Петри успешно импортирована.',
    importFailedTitle: 'Ошибка импорта',
    importFailedDescription: 'Выбранный файл не является корректной моделью сети Петри.',
    initialStateSavedTitle: 'Начальное состояние сохранено',
    initialStateSavedDescription: 'Теперь это состояние можно восстановить в любой момент.',
    initialStateRestoredTitle: 'Начальное состояние восстановлено',
    initialStateRestoredDescription: 'Модель сброшена к сохранённому состоянию.',
    canvasResetTitle: 'Холст очищен',
    canvasResetDescription: 'Все элементы удалены.',
    exampleLoadedTitle: 'Пример загружен',
    exampleLoadedDescription: 'Загружен пример «{name}».',
    exampleFailedTitle: 'Не удалось загрузить пример',
    exampleFailedDescription: 'Не удалось загрузить выбранный пример.',
    editPosition: 'Редактировать позицию',
    editTransition: 'Редактировать переход',
    editEdge: 'Редактировать дугу',
    tokens: 'Метки',
    delay: 'Задержка',
    label: 'Подпись',
    weight: 'Вес',
    labelPlaceholder: 'Введите подпись',
    labelPosition: 'Положение подписи',
    selectPosition: 'Выберите положение',
    save: 'Сохранить',
    positionTop: 'Сверху',
    positionRight: 'Справа',
    positionBottom: 'Снизу',
    positionLeft: 'Слева',
    errorTitle: 'Что-то пошло не так',
    errorDescription:
      'В симуляторе произошла непредвиденная ошибка. Попробуйте ещё раз или перезагрузите страницу.',
    tryAgain: 'Попробовать снова',
  },
  es: {
    appName: 'Redes de Petri temporizadas',
    position: 'Posición',
    transition: 'Transición',
    reset: 'Restablecer',
    saveState: 'Guardar estado',
    restoreState: 'Restaurar estado',
    export: 'Exportar',
    import: 'Importar',
    examples: 'Ejemplos',
    time: 'Tiempo: {time} u.t.',
    settings: 'Ajustes',
    displaySettings: 'Ajustes de visualización',
    showLabels: 'Mostrar etiquetas',
    showNumbers: 'Mostrar números',
    language: 'Idioma',
    exampleProducerConsumer: 'Productor–consumidor',
    exampleDiningPhilosophers: 'Filósofos cenando',
    exampleMutualExclusion: 'Exclusión mutua',
    exampleTrafficLight: 'Semáforo (con retrasos)',
    exampleAssemblyLine: 'Línea de ensamblaje (con retrasos)',
    exampleVendingMachine: 'Máquina expendedora',
    exportedTitle: 'Modelo exportado',
    exportedDescription: 'Tu red de Petri se exportó como JSON.',
    exportFailedTitle: 'Error al exportar',
    exportFailedDescription: 'No se pudo exportar el modelo.',
    importedTitle: 'Modelo importado',
    importedDescription: 'La red de Petri se importó correctamente.',
    importFailedTitle: 'Error al importar',
    importFailedDescription: 'El archivo seleccionado no es una red de Petri válida.',
    initialStateSavedTitle: 'Estado inicial guardado',
    initialStateSavedDescription: 'Puedes restaurar este estado en cualquier momento.',
    initialStateRestoredTitle: 'Estado inicial restaurado',
    initialStateRestoredDescription: 'El modelo volvió al estado guardado.',
    canvasResetTitle: 'Lienzo restablecido',
    canvasResetDescription: 'Se eliminaron todos los elementos.',
    exampleLoadedTitle: 'Ejemplo cargado',
    exampleLoadedDescription: 'Se cargó el ejemplo «{name}».',
    exampleFailedTitle: 'Error al cargar el ejemplo',
    exampleFailedDescription: 'No se pudo cargar el ejemplo seleccionado.',
    editPosition: 'Editar posición',
    editTransition: 'Editar transición',
    editEdge: 'Editar arco',
    tokens: 'Fichas',
    delay: 'Retraso',
    label: 'Etiqueta',
    weight: 'Peso',
    labelPlaceholder: 'Introduce una etiqueta',
    labelPosition: 'Posición de la etiqueta',
    selectPosition: 'Elige una posición',
    save: 'Guardar',
    positionTop: 'Arriba',
    positionRight: 'Derecha',
    positionBottom: 'Abajo',
    positionLeft: 'Izquierda',
    errorTitle: 'Algo salió mal',
    errorDescription:
      'El simulador encontró un error inesperado. Puedes intentarlo de nuevo o recargar la página.',
    tryAgain: 'Intentar de nuevo',
  },
} satisfies Record<Locale, Record<string, string>>

export type MessageKey = keyof (typeof messages)['en']

type I18nContextValue = {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: (key: MessageKey, vars?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue>({
  locale: 'en',
  setLocale: () => {},
  t: (key) => messages.en[key],
})

const STORAGE_KEY = 'petri-nets-locale'

function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value)
}

const localeListeners = new Set<() => void>()

function subscribeLocale(listener: () => void) {
  localeListeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    localeListeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

function getClientLocale(): Locale {
  const stored = window.localStorage.getItem(STORAGE_KEY)
  if (stored && isLocale(stored)) return stored
  const browserLocale = window.navigator.language.slice(0, 2).toLowerCase()
  return isLocale(browserLocale) ? browserLocale : 'en'
}

function getServerLocale(): Locale {
  return 'en'
}

function persistLocale(next: Locale) {
  window.localStorage.setItem(STORAGE_KEY, next)
  localeListeners.forEach((listener) => listener())
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, getClientLocale, getServerLocale)

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const setLocale = useCallback((next: Locale) => persistLocale(next), [])

  const value = useMemo<I18nContextValue>(() => {
    const t = (key: MessageKey, vars?: Record<string, string | number>) => {
      const template = messages[locale][key] ?? messages.en[key]
      if (!vars) return template
      return template.replace(/\{(\w+)\}/g, (match, name: string) =>
        name in vars ? String(vars[name]) : match,
      )
    }
    return { locale, setLocale, t }
  }, [locale, setLocale])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  return useContext(I18nContext)
}
