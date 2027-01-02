// A project in the list is a folder (Alex, 2 Jan 2027, 91 of https://claude.ai/artifact/8mGucMnQcQKM7Zh1kjQ3VK): its picture
// stands in a folder of quiet gold, in the very box a chat's round picture has, and Archived Projects is the same folder,
// shut. Classes pjf- and pja, at the end of styles.css. The picture itself stays Avatar's, so a group without one, and a
// picture that moves, look as they do everywhere.
import { Avatar } from './ui.jsx'

export function ProjectFolder({ size = 54, ...who }) {
  return <span className="av pjf" style={{ width: size, height: size }}><i className="pjf-back" /><i className="pjf-in"><Avatar {...who} size={size} group /></i></span>
}
export const ShutFolder = () => <i className="pjf pjf-shut"><i className="pjf-back" /><i className="pjf-in"><i /></i></i>
