import React from "react";
import { Link, useParams } from "react-router-dom";
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import coursesData from "../../data/coursesData";
import "../pages/VaidikVidhya/CourseDetail.css";

const LiveCourse = () => {
  const { slug } = useParams();

  const course = coursesData.find((item) => item.slug === slug);

  if (!course) {
    return (
      <>
        <Header />
        <div className="live-not-found">
          <h2>Course Not Found</h2>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Header />

      {/* Hero */}

      <section className="live-hero">

        <div className="live-container">

          <div className="live-left">

            <span className="live-tag">
              LIVE COURSE
            </span>

            <h1>{course.title}</h1>

            <p>
              Learn directly from expert mentors through live
              interactive classes. Ask questions, participate
              in discussions and receive personal guidance
              during every session.
            </p>

            <div className="live-price">

              <h2>{course.live.price}</h2>

              <span>Limited Seats Available</span>

            </div>

            <Link
              to="/checkout"
              className="live-btn"
            >
              Book Your Seat
            </Link>

          </div>

          <div className="live-right">

            <PlaceholderImg slot="live-course"
              src={course.image}
              alt={course.title}
            />

          </div>

        </div>

      </section>

      {/* Batch Details */}

      <section className="live-batch">

        <div className="live-container">

          <div className="section-title">

            <span>Upcoming Batch</span>

            <h2>Course Details</h2>

          </div>

          <div className="batch-grid">

            <div className="batch-card">
              <h3>Batch Start</h3>
              <p>{course.live.batch}</p>
            </div>

            <div className="batch-card">
              <h3>Duration</h3>
              <p>{course.live.duration}</p>
            </div>

            <div className="batch-card">
              <h3>Language</h3>
              <p>{course.language}</p>
            </div>

            <div className="batch-card">
              <h3>Certificate</h3>
              <p>{course.certificate}</p>
            </div>

          </div>

        </div>

      </section>

      {/* Features */}

      <section className="live-features">

        <div className="live-container">

          <div className="section-title">

            <span>Features</span>

            <h2>Why Join Live Classes?</h2>

          </div>

          <div className="feature-grid">

            <div className="feature-card">
              <h3>Live Interactive Sessions</h3>
              <p>Attend classes in real time.</p>
            </div>

            <div className="feature-card">
              <h3>Doubt Solving</h3>
              <p>Ask unlimited questions.</p>
            </div>

            <div className="feature-card">
              <h3>Expert Guidance</h3>
              <p>Learn from experienced mentors.</p>
            </div>

            <div className="feature-card">
              <h3>Assignments</h3>
              <p>Practice after every class.</p>
            </div>

            <div className="feature-card">
              <h3>Community Access</h3>
              <p>Join private discussion groups.</p>
            </div>

            <div className="feature-card">
              <h3>Certificate</h3>
              <p>Receive completion certificate.</p>
            </div>

          </div>

        </div>

      </section>

      {/* Schedule */}

      <section className="live-schedule">

        <div className="live-container">

          <div className="section-title">

            <span>Weekly Schedule</span>

            <h2>Class Timings</h2>

          </div>

          <div className="schedule-box">

            <ul>

              <li>📅 3 Live Classes Every Week</li>

              <li>🕒 Evening Batch (7 PM - 9 PM)</li>

              <li>🎥 Recording Available</li>

              <li>💬 Weekly Doubt Session</li>

              <li>📚 PDF Study Material</li>

              <li>🏆 Final Certificate</li>

            </ul>

          </div>

        </div>

      </section>

      {/* Pricing */}

      <section className="live-pricing">

        <div className="live-container">

          <div className="price-box">

            <h2>{course.live.price}</h2>

            <h4>{course.title}</h4>

            <p>
              Live classes with mentor support,
              assignments and certificate.
            </p>

            <Link
              to="/checkout"
              className="buy-btn"
            >
              Enroll in Live Course
            </Link>

          </div>

        </div>

      </section>

      {/* CTA */}

      <section className="live-cta">

        <div className="live-container">

          <h2>
            Ready to Join the Next Batch?
          </h2>

          <p>
            Reserve your seat today and begin your
            Vaidik Vidhya™ journey.
          </p>

          <Link
            to="/checkout"
            className="live-btn"
          >
            Book Seat Now
          </Link>

        </div>

      </section>

      <Footer />

    </>
  );
};

export default LiveCourse;