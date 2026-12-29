import {CappedPanel} from "./CappedPanel";
import {BasketPanel} from "./BasketPanel";
import {QuotePanel} from "./QuotePanel";
import {CashPanel} from "./CashPanel";
import {PassPanel} from "./PassPanel";
import s from "./DecisionLab.module.css";
export function DecisionLab(){
 return <section id="decision-lab" className={s.lab} aria-label="생활경제 선택 실험실">
 <h2>생활경제 선택 실험실</h2>
 <p>한 사람의 부담 한도가 낮을 때 비용을 어떻게 맞출까요? 묶음 배송비가 달라지면 싼 단가가 실제로도 싼 구매일까요? 견적의 미정 비용이 결정을 뒤집을까요? 확정된 조건만 직접 입력해 서로 다른 선택을 검증하는 도구입니다. 기존 21개 계산기와 별개인 비교 실험이며, 결과값은 서버로 전송하거나 저장하지 않습니다.</p>
 <nav className={s.nav} aria-label="선택 실험 목록"><a href="#decision-capped">공동비용 상한 배분</a><a href="#decision-basket">같은 배송 그룹 묶음 구매</a><a href="#decision-quote">견적 비용 범위 비교</a><a href="#decision-cash">현금 부족 달력</a><a href="#decision-pass">이용권 실제 방문 비교</a></nav>
 <article id="decision-capped" className={s.panel}><h3>공동비용 상한 배분</h3><p>각자 합의한 가중치와 상한 내에서 1원까지 비용을 나눕니다. 전체 상한이 총 비용보다 작으면 배분을 중단합니다.</p><p>가상 사례: 100,001원을 세 사람이 1:1:1로 분담하고 상한을 4만원/4만원/3만원으로 정하면 35,001원·35,000원·30,000원입니다. 합계 보존 및 동률의 1원 입력 순서 기준을 직접 재현할 수 있습니다.</p><p>계산 방법: 상한 초과자의 몫을 상한에 고정하고 남은 비용을 다시 가중 비례로 배분한 후 최대 잔여에 1원씩 추가합니다.</p><details><summary>내 조건으로 배분하기</summary><CappedPanel/></details></article>
 <article id="decision-basket" className={s.panel}><h3>같은 배송 그룹 묶음 구매</h3><p>동일 상품의 팩 수량과 재고, 함께 결제되는 배송비, 무료배송 기준 및 허용 여분을 확인해 실제 결제비용을 비교합니다.</p><p>가상 사례: 필요 10개, 6개 팩 10,000원과 4개 팩 7,000원, 같은 판매처 배송료 3,000원·17,000원 이상 무료. 한 팩씩 사면 17,000원으로 조건 충족, 무료 기준을 17,001원으로 올리면 20,000원으로 6개 팩 두 개와 가격 동률입니다.</p><p>계산 방법: 가능한 정수 팩 조합 중 필요 수량과 허용 여분을 만족시키는 경우만 계산합니다. 각각 실제 상품 합계에 배송 그룹별 비용을 더하고 총 비용이 같은 조합도 표시합니다.</p><details><summary>내 조건으로 구매 비교하기</summary><BasketPanel/></details></article>
 <article id="decision-quote" className={s.panel}><h3>견적 비용 범위 비교</h3><p>동등한 사양·비용 조건의 두 견적에 업체에서 확인한 비용 범위를 반영해 가격 우열이 바뀔 수 있는지 비교합니다. 미확인 항목은 0원이 아닙니다.</p><p>가상 사례: A 기본 90만원+추가비 0~8만원, B 94만원 확정. A − B 차이는 −4만원~+4만원이므로 우열 미확정입니다. 추가 비용이 4만원이면 동률입니다.</p><p>계산 방법: A와 B 각각의 하한과 상한을 합산하고 A 하한−B 상한, A 상한−B 하한으로 차이 범위를 표시합니다. 실제 비용 범위가 서로 독립적인 때만 비교합니다.</p><details><summary>내 조건으로 견적 비교하기</summary><QuotePanel/></details></article>
 <p>위 도구의 원화, 수량 및 조건은 입력 예시와 산술 모델입니다. 실제 가격·정산·법적 책임·세금·계약 품질 등을 확정하지 않으며 언제든 입력 조건을 바꿔 확인할 수 있습니다.</p>
 <article id="decision-cash" className={s.panel}><h3>현금 부족 달력</h3><p>종료 잔액이 플러스여도 중간 현금 부족을 확인하는 도구입니다. 가상 사례: 시작 10만원, 5일 20만원 출금, 5~7일 30만원 입금. 종료 잔액 20만원, 필요 추가 현금 0~10만원. 실제 입출금 날짜와 독립 조건을 확인해야 합니다.</p><p>계산 방법: 시작 현금에 입금은 더하고 출금은 뺍니다. 빠른 입금·늦은 출금과 늦은 입금·빠른 출금의 순서를 각각 구성해 기간 중 최저 잔액과 부족액을 비교합니다. 날짜가 같으면 입출금 우선순위도 반대로 놓습니다.</p><details><summary>내 현금 부족 계산하기</summary><CashPanel/></details></article><article id="decision-pass" className={s.panel}><h3>이용권 실제 방문 비교</h3><p>실제 예정일별 구매 전 비용을 비교합니다. 가상 사례: 1~20일 5회권 6만원, 방문 1·2·3·21·22·23일, 1회 1만5천원. 이용권+추가 결제 10만5천원, 매번 결제 9만원. 하루 한 번, 환불·갱신·기간연장은 제외합니다.</p><p>계산 방법: 시작일과 마지막 날을 포함해 기간 안의 예정일부터 구매 횟수를 차감하고 나머지는 1회 결제로 더합니다. 이용권 가격과 추가 결제 합계를 모든 방문을 매번 결제하는 금액과 비교합니다.</p><details><summary>내 이용권 비교하기</summary><PassPanel/></details></article> </section>;
}
