import { createContext, useContext } from 'react'

/** The words being searched for, so any task shown can mark them. */
export const SearchWords = createContext<string[]>([])
export const useSearchWords = () => useContext(SearchWords)
