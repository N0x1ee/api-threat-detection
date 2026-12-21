export const initialState = {
  user: null,
  csrf: null,
  theme: localStorage.getItem('theme') || 'light',
  page: 'landing',
  run: null,
  dataset: 'synthetic',
  disabled: [],
  filters: { verdict: '', match: '', source: '' },
  selectedId: null,
}

export function reducer(state, action) {
  switch (action.type) {
    case 'SET_USER':
      return { ...state, user: action.user, csrf: action.csrf, page: 'overview' }
    case 'LOGOUT':
      return { ...initialState, theme: state.theme, page: 'landing' }
    case 'SET_THEME':
      localStorage.setItem('theme', action.theme)
      return { ...state, theme: action.theme }
    case 'SET_PAGE':
      return { ...state, page: action.page }
    case 'SET_RUN':
      return { ...state, run: action.run }
    case 'CLEAR_RUN':
      return { ...state, run: null }
    case 'SET_DATASET':
      return { ...state, dataset: action.dataset }
    case 'TOGGLE_MODEL':
      return {
        ...state,
        disabled: state.disabled.includes(action.name)
          ? state.disabled.filter((x) => x !== action.name)
          : [...state.disabled, action.name],
      }
    case 'SET_FILTER':
      return { ...state, filters: { ...state.filters, ...action.filter } }
    case 'SELECT_REQUEST':
      return { ...state, selectedId: action.id }
    default:
      return state
  }
}