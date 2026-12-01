package no.nav.data.polly.utlevering;

import lombok.RequiredArgsConstructor;
import no.nav.data.common.exceptions.NotFoundException;
import no.nav.data.common.utils.OptimisticLockingUtil;
import no.nav.data.polly.alert.AlertService;
import no.nav.data.polly.utlevering.domain.Utlevering;
import no.nav.data.polly.utlevering.domain.UtleveringRepository;
import no.nav.data.polly.utlevering.dto.UtleveringRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class UtleveringService {

    private final UtleveringRepository repository;
    private final AlertService alertService;


    @Transactional
    public List<Utlevering> getAllUtleveringer() {
        return repository.findAll();
    }

    @Transactional
    public Utlevering save(UtleveringRequest request) {
        // saveAndFlush → Hibernate har satt version før responsen bygges
        Utlevering utlevering = repository.saveAndFlush(new Utlevering().convertFromRequest(request));
        alertService.calculateEventsForDisclosure(utlevering.getId()); // TODO: calculateEventsForUtlevering
        return utlevering;
    }

    @Transactional
    public Utlevering update(UtleveringRequest request) {
        Utlevering existing = repository.findById(request.getIdAsUUID()).orElseThrow(() -> new NotFoundException("Cannot find Utlevering with id=" + request.getIdAsUUID()));
        OptimisticLockingUtil.checkVersion(existing, request.getVersion()); // Kaster OptimisticLockingFailureException hvis feil version 
        Utlevering utlevering = existing.convertFromRequest(request);
        alertService.calculateEventsForDisclosure(utlevering.getId()); // TODO: calculateEventsForUtlevering
        repository.flush(); // Vil medføre at Hibernate øker version før responsen bygges
        return utlevering;
    }

    @Transactional
    public Utlevering deleteById(UUID id, Integer expectedVersion) {
        Utlevering existing = repository.findById(id).orElseThrow(() -> new NotFoundException("Cannot find Utlevering with id=" + id));
        OptimisticLockingUtil.checkVersion(existing, expectedVersion); // Kaster OptimisticLockingFailureException hvis feil version 
        repository.deleteById(id);
        alertService.deleteEventsForDisclosure(id); // TODO: deleteEventsForUtlevering
        return existing;
    }

}
