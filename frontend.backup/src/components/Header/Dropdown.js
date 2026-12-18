import React, { useState } from "react";
import "./Header.css";
import { Link } from "react-router-dom";

const Dropdown = ({ categories = [] }) => {
  const [activeCategory, setActiveCategory] = useState(0);

  const currentCategory = categories[activeCategory];

  if (!currentCategory) return null;

  return (
    <div className="megaDropdown">
      {/* Left */}
      <div className="dropdownLeft">
        {categories.map((cat, index) => (
          <div
            key={index}
            className={`leftItem ${activeCategory === index ? "active" : ""}`}
            onMouseEnter={() => setActiveCategory(index)}
          >
            {cat.title}
          </div>
        ))}
      </div>

      {/* Right */}
      <div className="dropdownRight">
        <h3>{currentCategory.title}</h3>

        <div className="productGrid">
          {/* {currentCategory.items.map((item, index) => (
            <Link
              key={index}
              className="productItem"
              to={`/category/${encodeURIComponent(item)}`}
            >
              {item}
            </Link>
          ))} */}
          {currentCategory.items.map((item, index) => (
            <Link
              key={index}
              className="productItem"
              to={item.link || `/shop/${currentCategory.slug}/${item.slug}`}
            >
              {item.title}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Dropdown;
