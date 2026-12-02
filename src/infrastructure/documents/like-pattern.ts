// "50%_off" -> "%50\%\_off%": the user's text is matched literally
export const containsPattern = (text: string) =>
  `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`
