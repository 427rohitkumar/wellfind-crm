import { useNavigate, useSearchParams } from 'react-router-dom'
import { ListOrdered, Plus } from 'lucide-react'
import { Button } from '@/components/ui'
import { useLoad } from '@/pages/admin/useLoad'
import { listStudyMaterials } from '@/services/studyMaterialService'
import SchoolMaterialsBrowser from './SchoolMaterialsBrowser'
import StudyLibrary from './StudyLibrary'
import { sortClassesStrict } from './studyMaterialsData'

const TRACKS = [['school', 'School (Class 1–10)'], ['course', 'Online courses']]

/** Content Manager and Super Admin: all study material, school and online courses. */
export default function StudyMaterials() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const track = params.get('track') === 'course' ? 'course' : 'school'
  const { data } = useLoad(() => listStudyMaterials({ limit: 1 }), [])
  const allocated = data?.allocatedClasses

  return (
    <div className="page__section">
      <header className="page__header">
        <div className="page__headline">
          <h1 className="page__title">Study Materials</h1>
          <p className="page__description">Web notes and videos by board, class and chapter, and online course lessons. Review teacher notes and publish them to the website.</p>
        </div>
        <div className="page__action" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button variant="outline" onClick={() => navigate('/admin/study-materials/chapters')}><ListOrdered size={15} /> Chapters</Button>
          <Button onClick={() => navigate(`/admin/study-materials/new${track === 'course' ? '?track=course' : ''}`)}><Plus size={15} /> New note</Button>
        </div>
      </header>

      {allocated?.length > 0 && <p className="wf-muted">You manage school material of {sortClassesStrict(allocated, (c) => c).join(', ')}. Online courses are open to every Content Manager.</p>}

      <div className="toggle-group" role="group" aria-label="Category" style={{ marginBottom: 12 }}>
        {TRACKS.map(([key, label]) => (
          <button key={key} type="button" className="toggle" data-state={track === key ? 'active' : undefined} aria-pressed={track === key} onClick={() => setParams(key === 'course' ? { track: 'course' } : {})}>{label}</button>
        ))}
      </div>

      {track === 'course'
        ? <StudyLibrary key="course" base="/admin/study-materials" course fixed={{ track: 'course' }} />
        : <SchoolMaterialsBrowser base="/admin/study-materials" />}
    </div>
  )
}
