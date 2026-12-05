import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui'
import StudyLibrary from '@/pages/admin/StudyLibrary'

const TABS = {
  students: { label: 'For my students', fixed: { forMyStudents: true }, showStatus: false, emptyText: 'No published note fits the class, subject and board of your students yet. Try All school notes.' },
  school: { label: 'All school notes', fixed: { track: 'school', status: 'published' }, showStatus: false },
  courses: { label: 'Online courses', fixed: { track: 'course', status: 'published' }, showStatus: false, course: true },
  mine: { label: 'My notes', fixed: { mine: true }, showStatus: true, emptyText: 'You have not written a note yet. Use New note.' },
}

export default function TeacherStudyMaterials() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const key = TABS[params.get('tab')] ? params.get('tab') : 'students'
  const tab = TABS[key]

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Study Materials</h1>
          <p className="page__description">Read and print published notes for your students, or write your own and send it to the Content Manager for review.</p>
        </div>
        <div className="page__action">
          <Button onClick={() => navigate('/teacher/study-materials/new')}><Plus size={15} /> New note</Button>
        </div>
      </header>

      <div className="toggle-group" role="group" aria-label="Library" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        {Object.entries(TABS).map(([k, t]) => (
          <button key={k} type="button" className="toggle" data-state={k === key ? 'active' : undefined} aria-pressed={k === key} onClick={() => setParams({ tab: k })}>{t.label}</button>
        ))}
      </div>

      <StudyLibrary key={key} base="/teacher/study-materials" course={tab.course} fixed={tab.fixed} showStatus={tab.showStatus} emptyText={tab.emptyText} />
    </div>
  )
}
