import { useState, useEffect } from 'react'
import {
  BookOpen,
  IndianRupee,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Card, Badge, Button } from '@/components/ui'
import { getCourses } from './coursesService'

export default function AdminCourseAnalytics() {
  const [courses, setCourses] = useState([])

  useEffect(() => {
    setCourses(getCourses())
  }, [])

  const totalCourses = courses.length
  const totalStudentsEnrolled = courses.reduce((sum, c) => sum + (c.analytics?.totalEnrolled || 0), 0)
  const totalRevenue = courses.reduce((sum, c) => sum + (c.analytics?.totalRevenue || 0), 0)
  const avgCompletion = Math.round(
    courses.reduce((sum, c) => sum + (c.analytics?.avgCompletion || 0), 0) / (courses.length || 1)
  )

  const allPurchases = courses
    .flatMap((c) => (c.recentPurchases || []).map((p) => ({ ...p, courseTitle: c.title })))
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))

  return (
    <div className="page__section">
      {/* Header */}
      <header className="page__header" style={{ marginBottom: 20 }}>
        <div className="page__headline">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="page__title">Course Sales & Analytics</h1>
            <Badge variant="primary" size="sm">Live Insights</Badge>
          </div>
          <p className="page__description">
            Track student enrollment volume, gross revenue, and course completion rates synced from Sailvam AI LMS and Razorpay.
          </p>
        </div>
      </header>

      {/* KPI Stat Cards */}
      <div className="wf-stat-grid" style={{ marginBottom: 24 }}>
        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-primary"><BookOpen size={20} /></span>
          <div>
            <small>Total Skill Courses</small>
            <b>{totalCourses} Courses</b>
            <span>Published in Catalog</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-info"><Users size={20} /></span>
          <div>
            <small>Total Course Enrollments</small>
            <b>{totalStudentsEnrolled} Students</b>
            <span>Across all skill tracks</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-success"><IndianRupee size={20} /></span>
          <div>
            <small>Total Online Revenue</small>
            <b>₹{totalRevenue.toLocaleString('en-IN')}</b>
            <span>Razorpay gross collections</span>
          </div>
        </div>

        <div className="wf-stat-card">
          <span className="wf-stat-card__icon is-warning"><TrendingUp size={20} /></span>
          <div>
            <small>Average Completion Rate</small>
            <b>{avgCompletion}%</b>
            <span>Synced from Sailvam AI LMS</span>
          </div>
        </div>
      </div>

      {/* Sales Breakdown by Course Table */}
      <Card style={{ marginBottom: 24 }}>
        <div className="wf-sectionhead" style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16 }}>Sales Breakdown by Skill Course</h3>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
              Individual performance, student volume, and revenue generated per skill offering
            </p>
          </div>
        </div>

        <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
          <table className="wf-custom-table">
            <thead>
              <tr>
                <th style={{ minWidth: 260, textAlign: 'left' }}>Course Title</th>
                <th style={{ minWidth: 150, textAlign: 'left' }}>Category</th>
                <th style={{ minWidth: 140, textAlign: 'left' }}>Skill Level</th>
                <th style={{ minWidth: 110, textAlign: 'left' }}>Offer Price</th>
                <th style={{ minWidth: 100, textAlign: 'center' }}>Students</th>
                <th style={{ minWidth: 130, textAlign: 'left' }}>Gross Revenue</th>
                <th style={{ minWidth: 100, textAlign: 'center' }}>Completion</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td style={{ fontWeight: 600, color: 'var(--color-foreground)' }}>{c.title}</td>
                  <td style={{ whiteSpace: 'nowrap' }}><Badge variant="outline" size="xs">{c.category}</Badge></td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{c.skillLevel || 'Beginner'}</td>
                  <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                    ₹{c.pricing?.salePrice?.toLocaleString('en-IN')}
                  </td>
                  <td style={{ whiteSpace: 'nowrap', textAlign: 'center', fontWeight: 700, color: 'var(--color-primary)' }}>
                    {c.analytics?.totalEnrolled || 0}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <b style={{ color: '#16a34a', fontSize: 14 }}>
                      ₹{(c.analytics?.totalRevenue || 0).toLocaleString('en-IN')}
                    </b>
                  </td>
                  <td style={{ whiteSpace: 'nowrap', textAlign: 'center', fontWeight: 600 }}>
                    {c.analytics?.avgCompletion || 0}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Recent Student Enrollments & Orders Table */}
      <Card>
        <div className="wf-sectionhead" style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16 }}>Recent Student Enrollments & Orders</h3>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--color-muted-foreground)' }}>
              Live customer checkouts received through Razorpay payment gateway
            </p>
          </div>
        </div>

        <div className="wf-table-wrap" style={{ overflowX: 'auto' }}>
          <table className="wf-custom-table">
            <thead>
              <tr>
                <th style={{ minWidth: 160, textAlign: 'left' }}>Student Name</th>
                <th style={{ minWidth: 200, textAlign: 'left' }}>Email</th>
                <th style={{ minWidth: 240, textAlign: 'left' }}>Course Purchased</th>
                <th style={{ minWidth: 110, textAlign: 'left' }}>Amount Paid</th>
                <th style={{ minWidth: 130, textAlign: 'left' }}>Payment Method</th>
                <th style={{ minWidth: 110, textAlign: 'left' }}>Date</th>
                <th style={{ minWidth: 90, textAlign: 'center' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {allPurchases.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '30px', color: 'var(--color-muted-foreground)' }}>
                    No orders recorded yet.
                  </td>
                </tr>
              ) : (
                allPurchases.map((item, idx) => (
                  <tr key={idx}>
                    <td style={{ fontWeight: 600, color: 'var(--color-foreground)', whiteSpace: 'nowrap' }}>
                      {item.studentName}
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--color-muted-foreground)', whiteSpace: 'nowrap' }}>
                      {item.email}
                    </td>
                    <td style={{ fontSize: 13, fontWeight: 500 }}>
                      {item.courseTitle}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <b style={{ color: 'var(--color-foreground)' }}>₹{item.amount?.toLocaleString('en-IN')}</b>
                    </td>
                    <td style={{ fontSize: 12.5, whiteSpace: 'nowrap', color: 'var(--color-muted-foreground)' }}>
                      {item.paymentMethod}
                    </td>
                    <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>
                      {item.date}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', textAlign: 'center' }}>
                      <Badge size="xs" variant="success">{item.status}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
