import os
from sqlalchemy import create_engine, Column, Integer, String, DateTime, Float, Text
from sqlalchemy.orm import declarative_base, sessionmaker

# Ensure mysql connection details are configured. You might want to update these with real credentials.
DB_USER = os.environ.get('DB_USER', 'root')
DB_PASS = os.environ.get('DB_PASS', 'root')
DB_HOST = os.environ.get('DB_HOST', 'localhost')
DB_NAME = os.environ.get('DB_NAME', 'psu_ubl_dashboard')

# Create the database URL
DATABASE_URL = f"mysql+pymysql://{DB_USER}:{DB_PASS}@{DB_HOST}/{DB_NAME}"

try:
    engine = create_engine(DATABASE_URL, echo=False)
except Exception as e:
    # Fallback to sqlite if mysql is not available for testing/development
    print(f"Failed to connect to MySQL ({e}), falling back to SQLite")
    DATABASE_URL = "sqlite:///psu_ubl_dashboard.db"
    engine = create_engine(DATABASE_URL, echo=False)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class CaseRecord(Base):
    __tablename__ = "case_records"

    id = Column(Integer, primary_key=True, index=True)
    s_no = Column(String(100), unique=True, nullable=False)
    case_receipt_date = Column(DateTime, nullable=True)
    case_assign_date_and_time = Column(DateTime, nullable=True)
    case_assigned_to = Column(String(255), nullable=True)
    authorized_by = Column(String(255), nullable=True)
    business_type = Column(String(255), nullable=True)
    tpc = Column(String(255), nullable=True)
    case_type = Column(String(255), nullable=True) # TYPE column
    customer_name_address = Column(Text, nullable=True)
    system_case_id = Column(
        String(255),
        nullable=False,
        index=True
    )
    trade_operations_ref_no = Column(
        String(255),
        unique=True,
        nullable=True
    )
    same_day_duplication = Column(String(255), nullable=True)
    currency = Column(String(50), nullable=True)
    document_transaction_amount = Column(Float, nullable=True)
    initial_assessment = Column(String(255), nullable=True) # HIT / CLEARED
    hit_details = Column(Text, nullable=True)
    first_hold_reason = Column(Text, nullable=True)
    first_hold_time = Column(DateTime, nullable=True)
    first_hold_response_time = Column(DateTime, nullable=True)
    second_hold_reason = Column(Text, nullable=True)
    second_hold_time = Column(DateTime, nullable=True)
    second_hold_response_time = Column(DateTime, nullable=True)
    psu_remarks = Column(Text, nullable=True)
    psu_remarks_time = Column(DateTime, nullable=True)
    tat = Column(String(100), nullable=True) # Can be Float depending on actual parsing

def init_db():
    Base.metadata.create_all(bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

if __name__ == "__main__":
    init_db()
    print("Database tables created successfully.")
