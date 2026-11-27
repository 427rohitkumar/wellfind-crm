import { useState, useEffect } from 'react'
import {
  Code,
  Layers,
  Plus,
  Sparkles,
  TrendingUp,
  Video,
  X,
} from 'lucide-react'
import { Card, Badge, Button } from '@/components/ui'
import { getCategories, saveCategory, getCourses } from './coursesService'

export default function AdminCourseCategories() {
  const [categories, setCategories] = useState([])
  const [courses, setCourses] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [newCatName, setNewCatName] = useState('')

  useEffect(() => {
    setCategories(getCategories())
    setCourses(getCourses())
  }, [])

  const handleAddCategory = (e) => {
    e.preventDefault()
    if (!newCatName.trim()) return

    const newCat = {
      id: `cat-${Date.now()}`,
      name: newCatName.trim(),
      count: 0,
      icon: 'Layers',
    }

    const updated = saveCategory(newCat)
    setCategories(updated)
    setNewCatName('')
    setShowModal(false)
  }

  return (
    <div className="page__section">
      {/* Header */}
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">Skill Course Categories</h1>
            <Badge variant="primary" size="sm">{categories.length} Categories</Badge>
          </div>
          <p className="page__description">
            Organize courses by industry tracks, software domains, and vocational skills.
          </p>
        </div>
        <div className="page__action">
          <Button variant="primary" onClick={() => setShowModal(true)}>
            <Plus size={16} style={{ marginRight: 6 }} /> Add Skill Category
          </Button>
        </div>
      </header>

      {/* Categories Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
        {categories.map((cat) => {
          const courseCount = courses.filter((c) => c.category === cat.name).length
          return (
            <Card key={cat.id} style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 10,
                      background: 'rgba(37, 99, 235, 0.1)',
                      color: 'var(--color-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Layers size={22} />
                  </div>
                  <Badge variant="primary" size="sm">
                    {courseCount} {courseCount === 1 ? 'Course' : 'Courses'}
                  </Badge>
                </div>

                <h3 style={{ fontSize: 17, fontWeight: 700, margin: '0 0 6px', color: 'var(--color-foreground)' }}>
                  {cat.name}
                </h3>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--color-muted-foreground)', lineHeight: 1.4 }}>
                  Practical, laptop-based skill track with hands-on projects and video curriculum.
                </p>
              </div>

              <div style={{ marginTop: 20, paddingTop: 14, borderTop: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--color-muted-foreground)' }}>
                <span>Delivery: Sailvam AI LMS</span>
                <span style={{ fontWeight: 600, color: 'var(--color-foreground)' }}>Active</span>
              </div>
            </Card>
          )
        })}
      </div>

      {/* Add Category Modal */}
      {showModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(0, 0, 0, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false)
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 440,
              background: 'var(--color-surface)',
              borderRadius: 14,
              padding: 24,
              border: '1px solid var(--color-border)',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Add Skill Category</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-muted-foreground)' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddCategory}>
              <div style={{ marginBottom: 18 }}>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                  Category Name <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="text"
                  className="wf-form-input"
                  placeholder="e.g. Cloud & DevOps, Mobile App Development"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <Button type="button" variant="outline" onClick={() => setShowModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Create Category
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
