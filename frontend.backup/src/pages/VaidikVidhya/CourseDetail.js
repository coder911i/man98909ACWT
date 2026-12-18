import React from "react";
import { useParams, Link } from "react-router-dom";
import PlaceholderImg from "../../components/ProductImage/PlaceholderImg";
import Header from "../../components/Header/Header";
import Footer from "../../components/Footer/Footer";
import coursesData from "../../data/coursesData";
import "../pages/VaidikVidhya/CourseDetail.css";

const CourseDetail = () => {
  const { slug } = useParams();

  const course = coursesData.find((item) => item.slug === slug);

  if (!course) {
    return (
      <>
        <Header />
        <div className="course-not-found">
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

      <section className="course-hero">

        <div className="course-container">

          <div className="course-left">

            <span className="course-tag">
              Vaidik Vidhya™
            </span>

            <h1>{course.title}</h1>

            <p>{course.overview}</p>

            <div className="course-info">

              <div>

                <h5>Duration</h5>

                <span>{course.duration}</span>

              </div>

              <div>

                <h5>Level</h5>

                <span>{course.level}</span>

              </div>

              <div>

                <h5>Language</h5>

                <span>{course.language}</span>

              </div>

              <div>

                <h5>Certificate</h5>

                <span>{course.certificate}</span>

              </div>

            </div>

          </div>

          <div className="course-right">

            <PlaceholderImg slot="course-detail"
              src={course.image}
              alt={course.title}
            />

          </div>

        </div>

      </section>

      {/* About */}

      <section className="course-about">

        <div className="course-container">

          <div className="title">

            <h2>Course Overview</h2>

          </div>

          <p>{course.description}</p>

        </div>

      </section>

      {/* Features */}

      <section className="course-feature">

        <div className="course-container">

          <div className="title">

            <h2>What You'll Learn</h2>

          </div>

          <div className="feature-grid">

            {course.features.map((item, index) => (

              <div
                className="feature-card"
                key={index}
              >
                ✔ {item}
              </div>

            ))}

          </div>

        </div>

      </section>

      {/* Syllabus */}

      <section className="course-syllabus">

        <div className="course-container">

          <div className="title">

            <h2>Complete Syllabus</h2>

          </div>

          {course.syllabus.map((module, index) => (

            <div
              className="module-card"
              key={index}
            >

              <h3>{module.module}</h3>

              <ul>

                {module.topics.map((topic, i) => (

                  <li key={i}>{topic}</li>

                ))}

              </ul>

            </div>

          ))}

        </div>

      </section>

      {/* Benefits */}

      <section className="course-benefits">

        <div className="course-container">

          <div className="title">

            <h2>Benefits</h2>

          </div>

          <div className="benefit-grid">

            {course.benefits.map((item, index) => (

              <div
                className="benefit-cardf"
                key={index}
              >
                {item}
              </div>

            ))}

          </div>

        </div>

      </section>

      {/* CTA */}

      <section className="course-cta">

        <div className="course-container">

          <h2>
            Choose Your Learning Mode
          </h2>

          <div className="course-buttons">

            <Link
              to={`/course/${course.slug}/recorded`}
              className="record-btn"
            >
              Recorded Course
            </Link>

            <Link
              to={`/course/${course.slug}/live`}
              className="live-btn"
            >
              LIVE Course
            </Link>

          </div>

        </div>

      </section>

      <Footer />
    </>
  );
};

export default CourseDetail;