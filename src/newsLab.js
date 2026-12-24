// whether What's New shows its lab: true sections: only to who sees what is still being built (inThemeLab; set by Chat.jsx)
let LAB = false
export const newsLab = (v) => { LAB = !!v }
export const newsLabOn = () => LAB
