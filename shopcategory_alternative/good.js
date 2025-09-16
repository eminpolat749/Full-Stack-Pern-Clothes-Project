import React, { useState, useEffect } from 'react'
import './CSS/ShopCategory.css'
import dropdown_icon from '../Components/Assets/dropdown_icon.png'
import Item from '../Components/Item/Item'

const ShopCategory = (props) => {
  const [products, setProducts] = useState([]);

  // sayfa yüklendiğinde backend'den verileri çek
  useEffect(() => {
    fetch("http://localhost:4000/allproducts")
      .then(res => res.json())
      .then(data => setProducts(data))
      .catch(err => console.error("Veriler alınırken hata:", err));
  }, []);

  return (
    <div className='shop-category'>
      <img className='shopcategory-banner' src={props.banner} alt="" />
      
      <div className="shopcategory-indexSort">
        <p>
          <span>Showing {products.length > 0 ? "1-" + products.length : "0"} </span> 
          out of {products.length} products
        </p>
        <div className="shopcategory-sort">
          Sort by <img src={dropdown_icon} alt="" />
        </div>
      </div>

      <div className="shopcategory-products">
        {products.map((item, i) => {
          if (props.category === item.category) {
            return (
              <Item 
                key={i} 
                id={item.id} 
                name={item.name} 
                image={item.image} 
                new_price={item.new_price} 
                old_price={item.old_price}
              />
            );
          } else {
            return null;
          }
        })}
      </div>

      <div className="shopcategory-loadmore">
        Explore More
      </div>
    </div>
  )
}

export default ShopCategory;
